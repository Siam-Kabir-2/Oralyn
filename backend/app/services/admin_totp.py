"""Admin-only RFC 6238 enrollment and short-lived verification proofs."""

import base64
import hashlib
import hmac
import json
import secrets
from io import BytesIO
from time import time
from urllib.parse import quote, urlencode
from uuid import uuid4

from cryptography.fernet import Fernet, InvalidToken
from PIL import Image
from reportlab.graphics.barcode.qrencoder import QRCode, QRErrorCorrectLevel

from app.core.auth import AuthenticatedUser


PROOF_TTL_SECONDS = 15 * 60
SETUP_TTL_SECONDS = 5 * 60
STEP_SECONDS = 30


def totp_code(key: bytes, step: int) -> str:
    digest = hmac.digest(key, step.to_bytes(8, "big"), hashlib.sha1)
    offset = digest[-1] & 15
    value = int.from_bytes(digest[offset:offset + 4], "big") & 0x7FFFFFFF
    return f"{value % 1_000_000:06d}"


def matching_step(secret: str, code: str) -> int | None:
    key = base64.b32decode(secret)
    current = int(time()) // STEP_SECONDS
    for step in (current, current - 1, current + 1):
        if hmac.compare_digest(totp_code(key, step), code):
            return step
    return None


def _setup_image(secret: str) -> str:
    label = quote("Oralyn:Admin", safe="")
    query = urlencode({"secret": secret, "issuer": "Oralyn", "algorithm": "SHA1",
                       "digits": 6, "period": STEP_SECONDS})
    qr = QRCode(None, QRErrorCorrectLevel.M)
    qr.addData(f"otpauth://totp/{label}?{query}")
    qr.make()
    count, border = qr.getModuleCount(), 4
    img = Image.new("1", (count + 2 * border, count + 2 * border), 255)
    for y in range(count):
        for x in range(count):
            if qr.isDark(y, x):
                img.putpixel((x + border, y + border), 0)
    buffer = BytesIO()
    img.resize((img.width * 6, img.height * 6), Image.Resampling.NEAREST).save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode("ascii")


class AdminTotp:
    def __init__(self, key: str):
        self.cipher = Fernet(key.encode("ascii"))

    def _seal(self, identity: AuthenticatedUser, purpose: str, **values: str) -> str:
        payload = {"purpose": purpose, "sub": identity.user_id, "sid": identity.session_id, **values}
        return self.cipher.encrypt(json.dumps(payload).encode()).decode("ascii")

    def _open(self, identity: AuthenticatedUser, purpose: str, token: str, ttl: int) -> dict | None:
        if not token or len(token) > 2048:
            return None
        try:
            payload = json.loads(self.cipher.decrypt(token.encode("ascii"), ttl=ttl))
        except (InvalidToken, ValueError):
            return None
        if (payload["purpose"], payload["sub"], payload["sid"]) != (purpose, identity.user_id, identity.session_id):
            return None
        return payload

    def begin_setup(self, identity: AuthenticatedUser) -> dict[str, str]:
        secret = base64.b32encode(secrets.token_bytes(20)).decode("ascii")
        return {
            "manual_key": secret,
            "qr_png": _setup_image(secret),
            "ticket": self._seal(identity, "setup", secret=secret, factor=str(uuid4())),
        }

    def read_setup(self, identity: AuthenticatedUser, ticket: str) -> dict | None:
        return self._open(identity, "setup", ticket, SETUP_TTL_SECONDS)

    def encrypt_secret(self, actor_id: str, factor: str, secret: str) -> str:
        payload = json.dumps({"sub": actor_id, "factor": factor, "secret": secret})
        return self.cipher.encrypt(payload.encode()).decode("ascii")

    def decrypt_secret(self, actor_id: str, factor: str, ciphertext: str) -> str:
        payload = json.loads(self.cipher.decrypt(ciphertext.encode("ascii")))
        if (payload.get("sub"), payload.get("factor")) != (actor_id, factor):
            raise InvalidToken
        return payload["secret"]

    def issue_proof(self, identity: AuthenticatedUser, factor: str) -> str:
        return self._seal(identity, "proof", factor=factor)

    def proof_factor(self, identity: AuthenticatedUser, token: str) -> str | None:
        payload = self._open(identity, "proof", token, PROOF_TTL_SECONDS)
        return payload["factor"] if payload else None
