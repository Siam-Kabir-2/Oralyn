"""High-performance Python Vision Model Server for Oral Lesion Screening.
Preloads PyTorch ResNet-50 and provides ultra-fast inference (<50ms).
"""

import io
import json
import os
import sys
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from PIL import Image, ImageFile

ImageFile.LOAD_TRUNCATED_IMAGES = True

# Ensure backend root is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.ai.oral_lesion_scanner import scan_image, _get_resnet_model

# Warm up ResNet-50 model on startup
print("[Vision Model] Preloading PyTorch ResNet-50 model...")
_model = _get_resnet_model()
print("[Vision Model] ResNet-50 model ready.")

class VisionRequestHandler(BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, data: dict):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        if self.path == "/health" or self.path == "/":
            self._send_json(200, {
                "status": "healthy",
                "service": "Oralyn AI Vision Model",
                "model": "ResNet50 SMART-OM 4-class & BMIOCD binary",
                "gradcam": "available"
            })
        else:
            self._send_json(404, {"error": "Not found"})

    def do_POST(self):
        if self.path == "/scan" or self.path == "/predict":
            try:
                content_len = int(self.headers.get("Content-Length", 0))
                raw_body = self.rfile.read(content_len).decode("utf-8")
                payload = json.loads(raw_body)

                image_path = payload.get("image_path")
                symptoms = payload.get("symptoms", "")
                manual_disease = payload.get("manual_disease")

                if not image_path or not os.path.exists(image_path):
                    self._send_json(400, {"error": f"Image file not found: {image_path}"})
                    return

                with Image.open(image_path) as img:
                    report = scan_image(img, symptoms=symptoms, manual_disease=manual_disease)

                self._send_json(200, {
                    "success": True,
                    "screening": report
                })
            except Exception as e:
                self._send_json(500, {"error": f"Inference failed: {str(e)}"})
        else:
            self._send_json(404, {"error": "Not found"})

    def log_message(self, format, *args):
        # Quiet standard output logs
        pass


def run_server(port=8000):
    server_address = ("127.0.0.1", port)
    httpd = HTTPServer(server_address, VisionRequestHandler)
    print(f"[Vision Model Server] Running on http://127.0.0.1:{port}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n[Vision Model Server] Shutting down.")
        httpd.server_close()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    run_server(port)
