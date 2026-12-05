import asyncio
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import httpx
from PIL import Image

from app.ai.checkpoints import Checkpoint, _download
from app.api.private_files import private_file
from app.core.auth import AuthenticatedUser
from app.core.config import Settings
from app.main import create_app


class Verifier:
    def verify(self, token):
        return AuthenticatedUser("user_deployment_test", "sess_deployment_test")


class Screening:
    def screen(self, image):
        return {"size": list(image.size)}


class VercelRuntimeTests(unittest.IsolatedAsyncioTestCase):
    async def test_large_private_download_is_streamed_byte_for_byte(self):
        content = b"abcd" * 1_200_000
        response = private_file(content, "application/pdf", disposition="attachment")
        chunks = [chunk async for chunk in response.body_iterator]
        self.assertEqual(b"".join(chunks), content)
        self.assertGreater(len(chunks), 1)
        self.assertEqual(response.headers["Cache-Control"], "private, no-store")
        self.assertEqual(response.headers["Content-Disposition"], "attachment")

    async def test_prefixed_and_legacy_routes_share_one_lazy_engine(self):
        settings = Settings(model_dir=Path("unused"), api_root_path="/api", lazy_screening=True)
        app = create_app(settings, token_verifier=Verifier())
        image = BytesIO()
        Image.new("RGB", (8, 8)).save(image, "PNG")
        upload = {"image": ("synthetic.png", image.getvalue(), "image/png")}
        headers = {"Authorization": "Bearer fixture"}
        with patch("app.main.load_screening_service", return_value=Screening()) as load:
            async with app.router.lifespan_context(app):
                async with httpx.AsyncClient(
                    transport=httpx.ASGITransport(app=app), base_url="http://testserver"
                ) as client:
                    self.assertEqual((await client.get("/api/live")).status_code, 200)
                    self.assertEqual((await client.get("/api/health")).status_code, 503)
                    self.assertEqual((await client.post("/api/predict", files=upload)).status_code, 401)
                    load.assert_not_called()
                    responses = await asyncio.gather(*(
                        client.post(path, files=upload, headers=headers)
                        for path in ("/predict", "/api/predict")
                    ))
                    self.assertEqual([response.json() for response in responses], [{"size": [8, 8]}] * 2)
                    self.assertEqual((await client.get("/api/health")).json(), {"status": "healthy"})
                    load.assert_called_once_with(settings)

    async def test_prefixed_upload_path_keeps_the_existing_body_limit(self):
        settings = Settings(model_dir=Path("unused"), api_root_path="/api", max_image_bytes=32,
                            max_request_overhead=0)
        app = create_app(settings, token_verifier=Verifier(), screening_service=Screening())
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://testserver"
        ) as client:
            for path in ("/api/predict", "/api/screenings"):
                response = await client.post(path, content=b"x" * 33)
                self.assertEqual(response.status_code, 413)


class CheckpointDownloadTests(unittest.TestCase):
    def test_cache_is_replaced_only_after_full_integrity_check(self):
        data = b"test checkpoint contents"
        checkpoint = Checkpoint("fixture.pth", len(data), sha256(data).hexdigest())
        with TemporaryDirectory() as directory:
            target = Path(directory) / checkpoint.name
            with httpx.Client(base_url="https://storage.example",
                              transport=httpx.MockTransport(lambda _: httpx.Response(200, content=data))) as client:
                _download(checkpoint, target, client, "private-models")
            self.assertTrue(checkpoint.matches(target))
            with httpx.Client(
                base_url="https://storage.example",
                transport=httpx.MockTransport(lambda _: httpx.Response(200, content=b"x" * len(data))),
            ) as client:
                with self.assertRaisesRegex(ValueError, "integrity check"):
                    _download(checkpoint, target, client, "private-models")
            self.assertTrue(checkpoint.matches(target))
            self.assertEqual(list(target.parent.iterdir()), [target])
