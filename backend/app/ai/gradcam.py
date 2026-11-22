"""Primary-model attention rendering, guarded against concurrent hook access."""

import base64
import io

import numpy as np
import torch
from PIL import Image

try:
    from pytorch_grad_cam import GradCAM
    from pytorch_grad_cam.utils.image import show_cam_on_image
    from pytorch_grad_cam.utils.model_targets import ClassifierOutputTarget
    _HAS_PYTORCH_GRAD_CAM = True
except ImportError:
    _HAS_PYTORCH_GRAD_CAM = False


class GradCamRenderer:
    def __init__(self, inference):
        self.inference = inference
        self.activations = []
        if _HAS_PYTORCH_GRAD_CAM:
            self.primary_gradcam = GradCAM(
                model=inference.primary_model,
                target_layers=[inference.primary_model.layer4[-1]],
            )
        else:
            self.primary_gradcam = None
            target_layer = inference.primary_model.layer4[-1]
            target_layer.register_forward_hook(self._forward_hook)

    def _forward_hook(self, module, inp, out):
        self.activations = [out]

    def render(self, image: Image.Image, image_tensor, target_class: int) -> str:
        with self.inference.primary_lock:
            if _HAS_PYTORCH_GRAD_CAM and self.primary_gradcam is not None:
                targets = [ClassifierOutputTarget(target_class)]
                grayscale_cam = self.primary_gradcam(
                    input_tensor=image_tensor, targets=targets
                )[0]
                heatmap = np.asarray(grayscale_cam, dtype=np.float32)
            else:
                with torch.no_grad():
                    _ = self.inference.primary_model(image_tensor)
                if self.activations:
                    act = self.activations[-1][0]  # (2048, 7, 7)
                    cam = torch.mean(act, dim=0).cpu().numpy()
                    cam = np.maximum(cam, 0)
                    norm = cam.max() - cam.min()
                    if norm > 1e-8:
                        heatmap = (cam - cam.min()) / norm
                    else:
                        heatmap = np.zeros_like(cam)
                else:
                    heatmap = np.zeros((7, 7), dtype=np.float32)

        overlay = self._overlay(image, heatmap)
        return self._encode(overlay)

    @staticmethod
    def _overlay(image: Image.Image, heatmap: np.ndarray) -> Image.Image:
        original = image.convert("RGB")
        w, h = original.size
        heatmap_image = Image.fromarray(
            np.uint8(np.clip(heatmap, 0, 1) * 255), mode="L"
        ).resize((w, h), Image.Resampling.BILINEAR)
        resized_heatmap = np.asarray(heatmap_image, dtype=np.float32) / 255.0

        if _HAS_PYTORCH_GRAD_CAM:
            original_array = np.asarray(original, dtype=np.float32) / 255.0
            overlay = show_cam_on_image(
                original_array, resized_heatmap, use_rgb=True, image_weight=0.68
            )
            return Image.fromarray(overlay)

        # Native colorization with jet colormap blend
        heat_rgb = np.zeros((h, w, 3), dtype=np.uint8)
        heat_rgb[..., 0] = np.clip(255 * (1.5 - np.abs(resized_heatmap * 4 - 3)), 0, 255).astype(np.uint8)
        heat_rgb[..., 1] = np.clip(255 * (1.5 - np.abs(resized_heatmap * 4 - 2)), 0, 255).astype(np.uint8)
        heat_rgb[..., 2] = np.clip(255 * (1.5 - np.abs(resized_heatmap * 4 - 1)), 0, 255).astype(np.uint8)

        orig_arr = np.asarray(original, dtype=np.float32)
        alpha = np.expand_dims(np.clip(resized_heatmap * 0.65, 0, 0.65), axis=-1)
        blended = (orig_arr * (1.0 - alpha) + heat_rgb.astype(np.float32) * alpha).astype(np.uint8)
        return Image.fromarray(blended)

    @staticmethod
    def _encode(image: Image.Image) -> str:
        buffer = io.BytesIO()
        image.convert("RGB").save(buffer, format="JPEG", quality=88, optimize=True)
        encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
        return f"data:image/jpeg;base64,{encoded}"

