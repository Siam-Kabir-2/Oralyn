"""SSLCommerz sandbox hosted checkout and server-to-server validation."""

from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from typing import Any
from urllib.parse import urlsplit

import httpx


SANDBOX = "https://sandbox.sslcommerz.com"
CHECKOUT_HOSTS = {"sandbox.sslcommerz.com", "sandbox-gw.sslcommerz.com"}


class GatewayUnavailable(Exception):
    pass


class InvalidGatewayPayment(Exception):
    pass


def _secure_origin(value: str) -> str | None:
    try:
        parsed = urlsplit(value)
    except ValueError:
        return None
    if (parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password
            or parsed.path not in ("", "/") or parsed.query or parsed.fragment):
        return None
    return value.rstrip("/")


def checkout_url(value: Any) -> str:
    try:
        parsed = urlsplit(value) if isinstance(value, str) else None
        if (parsed and parsed.scheme == "https" and parsed.hostname in CHECKOUT_HOSTS
                and parsed.port in (None, 443) and not parsed.username and not parsed.password
                and not parsed.fragment and parsed.path.startswith("/")):
            return value
    except ValueError:
        pass
    raise GatewayUnavailable("Unrecognized sandbox checkout URL")


@dataclass(frozen=True)
class ValidatedSandboxPayment:
    transaction_id: str
    validation_id: str
    amount_minor: int
    currency: str
    high_risk: bool


class SandboxGateway:
    def __init__(self, store_id: str, secret: str, callback_origin: str, patient_origin: str):
        self.store_id = store_id
        self.secret = secret
        self.callback_origin = _secure_origin(callback_origin)
        self.patient_origin = _secure_origin(patient_origin)

    @property
    def configured(self) -> bool:
        return bool(self.store_id and self.secret and self.callback_origin and self.patient_origin)

    async def _request(self, method: str, path: str, **kwargs) -> dict:
        # Send directly through the transport so validation credentials in the
        # provider's required query parameters stay out of HTTPX request logs.
        request = httpx.Request(method, SANDBOX + path, **kwargs)
        request.extensions["timeout"] = httpx.Timeout(12).as_dict()
        try:
            async with httpx.AsyncHTTPTransport() as transport:
                response = await transport.handle_async_request(request)
                try:
                    if response.status_code != 200:
                        raise GatewayUnavailable
                    await response.aread()
                    payload = response.json()
                finally:
                    await response.aclose()
        except (httpx.HTTPError, ValueError):
            raise GatewayUnavailable from None
        if not isinstance(payload, dict):
            raise GatewayUnavailable
        return payload

    async def start(self, transaction_id: str, amount_minor: int) -> str:
        base = self.callback_origin + "/payments/sandbox"
        response = await self._request("POST", "/gwprocess/v4/api.php", data={
            "store_id": self.store_id,
            "store_passwd": self.secret,
            "total_amount": f"{amount_minor // 100}.{amount_minor % 100:02}",
            "currency": "BDT",
            "tran_id": transaction_id,
            "success_url": base + "/success",
            "fail_url": base + "/return",
            "cancel_url": base + "/return",
            "ipn_url": base + "/ipn",
            # Sandbox data only. Do not share account or clinical details.
            "cus_name": "Oralyn Sandbox Customer",
            "cus_email": f"{transaction_id}@example.com",
            "cus_add1": "Sandbox",
            "cus_city": "Dhaka",
            "cus_state": "Dhaka",
            "cus_postcode": "1000",
            "cus_country": "Bangladesh",
            "cus_phone": "01000000000",
            "product_name": "Oralyn sandbox service",
            "product_category": "Services",
            "product_profile": "non-physical-goods",
            "shipping_method": "NO",
        })
        if response.get("status") != "SUCCESS":
            raise GatewayUnavailable
        return checkout_url(response.get("GatewayPageURL"))

    async def validate(self, transaction_id: str, validation_id: str) -> ValidatedSandboxPayment:
        response = await self._request("GET", "/validator/api/validationserverAPI.php", params={
            "val_id": validation_id,
            "store_id": self.store_id,
            "store_passwd": self.secret,
            "format": "json",
            "v": "1",
        })
        if (response.get("status") not in ("VALID", "VALIDATED")
                or response.get("tran_id") != transaction_id
                or response.get("val_id") != validation_id
                or response.get("currency") != "BDT"
                or response.get("currency_type", "BDT") != "BDT"
                or str(response.get("risk_level")) not in ("0", "1")):
            raise InvalidGatewayPayment
        try:
            amount = Decimal(str(response["amount"]))
            minor = amount * 100
            if not minor.is_finite() or not 1000 <= minor <= 50000000 or minor % 1:
                raise InvalidGatewayPayment
        except (InvalidOperation, KeyError, ValueError):
            raise InvalidGatewayPayment from None
        return ValidatedSandboxPayment(transaction_id, validation_id, int(minor), "BDT",
                                       str(response["risk_level"]) == "1")
