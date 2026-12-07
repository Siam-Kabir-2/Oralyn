"""Direct upload completion uses the Clerk session that created the grant."""

from io import BytesIO
from pathlib import Path
import unittest

import httpx
from PIL import Image

from app.api.upload import validate_image_payload
from app.core.auth import AuthenticatedUser
from app.core.config import Settings
from app.main import create_app


class UploadTests(unittest.IsolatedAsyncioTestCase):
    def test_screening_pixels_follow_exif_without_rewriting_the_upload(self):
        settings = Settings(model_dir=Path("unused"))
        with Image.new("RGB", (30, 18), (240, 80, 25)) as original:
            original.paste((15, 55, 210), (15, 0, 30, 18))
            for orientation, transpose in (
                (None, None),
                (3, Image.Transpose.ROTATE_180),
                (6, Image.Transpose.ROTATE_270),
                (8, Image.Transpose.ROTATE_90),
            ):
                with self.subTest(orientation=orientation), BytesIO() as stream:
                    exif = Image.Exif()
                    if orientation is not None:
                        exif[274] = orientation
                    original.save(stream, "JPEG", exif=exif)
                    contents = stream.getvalue()
                    validated = validate_image_payload(contents, settings)
                    with Image.open(stream) as decoded, validated.image as normalized:
                        expected = decoded if transpose is None else decoded.transpose(transpose)
                        self.assertEqual(normalized.size, expected.size)
                        self.assertEqual(normalized.tobytes(), expected.tobytes())
                    self.assertEqual(validated.contents, contents)
                    self.assertEqual((validated.content_type, validated.extension), ("image/jpeg", "jpg"))

    async def test_only_the_original_session_can_complete_the_upload(self):
        image = BytesIO()
        Image.new("RGB", (8, 8)).save(image, "PNG")
        contents = image.getvalue()

        class Sessions:
            def verify(self, token):
                return AuthenticatedUser("user_fixture", f"sess_{token}")

        class Screening:
            def screen(self, image):
                return {"size": list(image.size)}

        class Storage:
            deleted = False

            async def patient_is_banned(self, *_):
                return False

            async def sign_screening_upload(self, path):
                self.path = path
                return "https://storage.example/fixture"

            async def read_screening_upload(self, path, byte_size):
                if path != self.path or byte_size != len(contents):
                    raise AssertionError("The staged object must match the grant")
                return contents

            async def delete_screening_upload(self, path):
                if path != self.path:
                    raise AssertionError("Cleanup must remove only the matched object")
                self.deleted = True

            async def close(self):
                pass

        repository = Storage()
        settings = Settings(model_dir=Path("unused"), upload_ticket_key="x" * 32)
        app = create_app(settings, screening_service=Screening(), token_verifier=Sessions(),
                         history_repository_factory=lambda: repository)
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://testserver"
        ) as client:
            headers = {"Authorization": "Bearer original"}
            grant = await client.post("/screenings/uploads", headers=headers,
                                      json={"byte_size": len(contents)})
            self.assertEqual(grant.status_code, 200)
            self.assertEqual(grant.headers["Cache-Control"], "private, no-store")
            payload = {"ticket": grant.json()["ticket"]}
            path = "/screenings/uploads/complete"
            rejected = await client.post(path, headers={"Authorization": "Bearer other"}, json=payload)
            self.assertEqual(rejected.status_code, 403)
            self.assertFalse(repository.deleted)
            accepted = await client.post(path, headers=headers, json=payload)
            self.assertEqual(accepted.json(), {"size": [8, 8]})
            self.assertTrue(repository.deleted)
