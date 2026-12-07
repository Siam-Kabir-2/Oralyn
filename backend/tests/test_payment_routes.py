"""Sandbox payment coverage with synthetic gateway and data-layer responses."""

import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import httpx
from cryptography.fernet import Fernet
from fastapi import HTTPException

from app.core.auth import AuthenticatedUser
from app.core.config import Settings
from app.main import create_app
from app.persistence.supabase import SandboxFinanceSetupRequired
from app.services.admin_totp import AdminTotp
from app.services.sslcommerz import InvalidGatewayPayment, SandboxGateway, ValidatedSandboxPayment


class Verifier:
    def verify(self, token):
        if token == "admin":
            return AuthenticatedUser("user_admin", "sess_admin")
        if token != "patient":
            raise HTTPException(401, "Unauthorized")
        return AuthenticatedUser("user_patient", "sess_test")


class Repository:
    def __init__(self):
        self.calls = []
        self.id = str(uuid4())
        self.transaction = "a" * 30
        self.checkout_url = None
        self.settled = False
        self.factor = str(uuid4())

    async def close(self):
        pass

    async def identity_profile(self, token, user_id):
        return {"application_role": token}

    async def admin_record_rpc(self, function, payload):
        if function == "admin_authenticator_state" and payload["p_actor"] == "user_admin":
            return {"id": self.factor}
        raise AssertionError("Unexpected Admin authenticator request")

    async def sandbox_payment_rpc(self, function, payload):
        self.calls.append((function, payload))
        result = {"id": self.id, "state": "open", "amount_minor": 52751, "currency": "BDT"}
        if function == "sandbox_reserve_checkout":
            return {**result, "created": self.checkout_url is None, "transaction_id": self.transaction,
                    "checkout_url": self.checkout_url}
        if function == "sandbox_publish_checkout":
            self.checkout_url = payload["p_url"]
            return {**result, "checkout_url": self.checkout_url}
        if function == "sandbox_checkout_status":
            return {**result, "checkout_url": self.checkout_url, "transaction_id": self.transaction}
        if function == "sandbox_callback_status":
            return {**result, "state": "paid"} if self.settled else None
        if function == "sandbox_settle_checkout":
            self.settled = True
        return result


class PaymentRouteTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.repo = Repository()
        key = Fernet.generate_key().decode("ascii")
        self.admin = {"Authorization": "Bearer admin", "X-Oralyn-Admin-Proof": AdminTotp(key).issue_proof(
            AuthenticatedUser("user_admin", "sess_admin"), self.repo.factor,
        )}
        self.settings = Settings(
            model_dir=Path("unused"), sandbox_store_id="test", sandbox_store_secret="test",
            sandbox_callback_origin="https://api.example.test",
            sandbox_patient_origin="https://portal.example.test",
            admin_totp_key=key,
        )
        app = create_app(self.settings, screening_service=object(), token_verifier=Verifier(),
                         history_repository_factory=lambda: self.repo)
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
        self.addAsyncCleanup(self.client.aclose)
        self.auth = {"Authorization": "Bearer patient"}
        self.body = {"kind": "lab", "target_id": str(uuid4()), "expected_amount_minor": 52751}

    async def test_retry_reuses_checkout_and_never_takes_patient_or_price_from_client(self):
        path = "/payments/sandbox/checkout"
        self.assertEqual((await self.client.post(path, json=self.body)).status_code, 401)
        self.assertEqual((await self.client.post(path, headers=self.auth,
            json={**self.body, "patient_id": "user_forged"})).status_code, 422)
        self.assertEqual(self.repo.calls, [])
        with patch.object(SandboxGateway, "start", AsyncMock(
                return_value="https://sandbox.sslcommerz.com/checkout")) as gateway:
            first = await self.client.post(path, headers=self.auth, json=self.body)
            second = await self.client.post(path, headers=self.auth, json=self.body)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.json(), first.json())
        self.assertNotIn("transaction_id", first.json())
        self.assertEqual(first.headers["cache-control"], "private, no-store")
        self.assertEqual(self.repo.calls[0][1]["p_patient"], "user_patient")
        gateway.assert_called_once_with(self.repo.transaction, 52751)

    async def test_failed_gateway_validation_never_reaches_settlement(self):
        path = "/payments/sandbox/ipn"
        data = {"tran_id": self.repo.transaction, "val_id": "synthetic", "amount": "0.01", "status": "VALID"}
        with patch.object(SandboxGateway, "validate", AsyncMock(side_effect=InvalidGatewayPayment)):
            response = await self.client.post(path, data=data)
        self.assertEqual(response.status_code, 422)
        self.assertEqual([call[0] for call in self.repo.calls], ["sandbox_callback_status"])

    async def test_only_validated_proof_reaches_atomic_settlement(self):
        data = {"tran_id": self.repo.transaction, "val_id": "synthetic", "amount": "0.01"}
        proof = ValidatedSandboxPayment(self.repo.transaction, "synthetic", 52751, "BDT", False)
        with patch.object(SandboxGateway, "validate", AsyncMock(return_value=proof)) as gateway:
            ipn = await self.client.post("/payments/sandbox/ipn", data=data)
            success = await self.client.post("/payments/sandbox/success", data=data)
        self.assertEqual(ipn.status_code, 204)
        self.assertEqual(success.status_code, 303)
        self.assertEqual(success.headers["location"], f"https://portal.example.test/patient?checkout={self.repo.id}")
        gateway.assert_called_once_with(self.repo.transaction, "synthetic")
        self.assertEqual([call[0] for call in self.repo.calls], [
            "sandbox_callback_status", "sandbox_settle_checkout", "sandbox_callback_status",
        ])
        self.assertEqual(self.repo.calls[1][1], {
            "p_transaction": self.repo.transaction, "p_validation": "synthetic", "p_minor": 52751,
            "p_currency": "BDT", "p_high_risk": False,
        })

    async def test_cancel_return_does_not_settle_or_invalidate_checkout(self):
        response = await self.client.post("/payments/sandbox/return", data={"status": "VALID"})
        self.assertEqual(response.status_code, 303)
        self.assertEqual(self.repo.calls, [])

    async def test_owner_can_read_receipt_with_gateway_disabled(self):
        self.repo.checkout_url = "https://sandbox.sslcommerz.com/checkout"
        app = create_app(Settings(model_dir=Path("unused")), screening_service=object(),
                         token_verifier=Verifier(), history_repository_factory=lambda: self.repo)
        path = f"/payments/sandbox/checkout/{self.repo.id}"
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            self.assertEqual((await client.get(path)).status_code, 401)
            result = await client.get(path, headers=self.auth)
            self.assertEqual((await client.post("/payments/sandbox/checkout", headers=self.auth,
                                               json=self.body)).status_code, 503)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.headers["cache-control"], "private, no-store")
        self.assertEqual(result.json()["state"], "open")
        self.assertIsNone(result.json()["checkout_url"])
        self.assertNotIn("transaction_id", result.json())
        self.assertEqual(self.repo.calls, [
            ("sandbox_checkout_status", {"p_patient": "user_patient", "p_intent": self.repo.id}),
        ])

    async def test_sandbox_finance_writes_use_the_session_actor(self):
        request_id = str(uuid4())
        withdrawal = "/payments/sandbox/doctor/withdrawals"
        decision = f"/payments/sandbox/admin/withdrawals/{request_id}"
        body = {"request_id": request_id, "amount_minor": 3200}
        self.assertEqual((await self.client.post(withdrawal, json=body)).status_code, 401)
        self.assertEqual((await self.client.post(withdrawal, headers=self.auth,
            json={**body, "doctor_id": "user_forged"})).status_code, 422)
        self.assertEqual((await self.client.put(decision, headers=self.auth,
            json={"state": "rejected", "reason": " Test review "})).status_code, 403)
        self.assertEqual((await self.client.put(decision, headers={"Authorization": "Bearer admin"},
            json={"state": "rejected", "reason": " Test review "})).status_code, 403)
        self.assertEqual((await self.client.put(decision, headers=self.admin,
            json={"state": "rejected", "reason": " "})).status_code, 422)
        self.assertEqual(self.repo.calls, [])
        self.assertEqual((await self.client.post(withdrawal, headers=self.auth, json=body)).status_code, 201)
        self.assertEqual((await self.client.put(decision, headers=self.admin,
            json={"state": "rejected", "reason": " Test review "})).status_code, 200)
        self.assertEqual(self.repo.calls, [
            ("sandbox_request_withdrawal", {"p_actor": "user_patient", "p_request": request_id, "p_amount": 3200}),
            ("sandbox_resolve_withdrawal", {"p_actor": "user_admin", "p_request": request_id,
                                           "p_state": "rejected", "p_reason": "Test review"}),
        ])

    async def test_admin_finance_views_require_the_authenticator_and_use_verified_actor(self):
        url = "/payments/sandbox/admin/finance/ledger?filter=held&offset=25"
        self.assertEqual((await self.client.get(url, headers=self.auth)).status_code, 403)
        self.assertEqual((await self.client.get(url, headers={"Authorization": "Bearer admin"})).status_code, 403)
        self.assertEqual((await self.client.get(url, headers=self.admin)).status_code, 200)
        self.assertEqual(self.repo.calls, [("sandbox_admin_finance_page", {
            "p_actor": "user_admin", "p_section": "ledger", "p_filter": "held", "p_offset": 25,
        })])

    async def test_missing_sandbox_schema_reports_setup_required(self):
        with patch.object(self.repo, "sandbox_payment_rpc", AsyncMock(side_effect=SandboxFinanceSetupRequired)):
            result = await self.client.get("/payments/sandbox/admin/finance", headers=self.admin)
        self.assertEqual(result.status_code, 503)
        self.assertEqual(result.json(), {"detail": "sandbox_finance_setup_required"})

    async def test_gateway_validation_enforces_identity_currency_and_exact_minor_units(self):
        gateway = SandboxGateway("test", "test", "https://api.example.test", "https://portal.example.test")
        data = {"status": "VALID", "amount": "527.51", "currency": "BDT",
                "risk_level": "1", "tran_id": self.repo.transaction, "val_id": "synthetic"}
        with patch.object(gateway, "_request", AsyncMock(return_value=data)):
            proof = await gateway.validate(self.repo.transaction, "synthetic")
        self.assertEqual(proof.amount_minor, 52751)
        self.assertTrue(proof.high_risk)
        for values in ({"amount": "527.515"}, {"amount": "NaN"}, {"currency": "USD"},
                       {"tran_id": "mismatch"}, {"val_id": "mismatch"}, {"status": "FAILED"}):
            with patch.object(gateway, "_request", AsyncMock(return_value={**data, **values})):
                with self.assertRaises(InvalidGatewayPayment):
                    await gateway.validate(self.repo.transaction, "synthetic")
