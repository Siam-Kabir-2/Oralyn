"""Admin HTTP authorization and narrow request/response contracts."""

import base64
import unittest
from pathlib import Path
from time import time
from uuid import uuid4

import httpx
from cryptography.fernet import Fernet
from fastapi import HTTPException

from app.core.auth import AuthenticatedUser
from app.core.config import Settings
from app.main import create_app
from app.persistence.supabase import PersistenceConflict
from app.services.admin_totp import AdminTotp, totp_code


VERSION = "2026-11-27T11:20:30+00:00"


class Verifier:
    def verify(self, token):
        if token == "other-session":
            return AuthenticatedUser("user_admin", "sess_other", 0)
        if token == "stale-admin":
            return AuthenticatedUser("user_admin", "sess_stale", 15)
        if token not in ("admin", "doctor", "patient"):
            raise HTTPException(401, "Invalid session")
        return AuthenticatedUser(f"user_{token}", f"sess_{token}", 0)


class AdminRepository:
    def __init__(self):
        self.role = "admin"
        self.reads = []
        self.writes = []
        self.conflict = False
        self.directory_id = str(uuid4())
        self.lab_reference = str(uuid4())
        self.factor = {"id": str(uuid4()), "secret": "fixture"}
        self.last_step = -1

    async def close(self):
        pass

    async def identity_profile(self, token, user_id):
        return {"application_role": self.role if user_id == "user_admin" else token}

    async def list_admin_rows(self, table, params):
        self.reads.append((table, params))
        return [{
            "directory_id": self.directory_id, "display_name": "Synthetic Doctor",
            "specialization": "Dentistry", "qualification": "Synthetic",
            "registration_reference": "DEMO-1", "workplace": None,
            "verification_state": "pending", "consultation_fee_minor": None,
            "updated_at": VERSION, "clerk_user_id": "user_internal",
        }]

    async def change_admin_record(self, function, payload):
        if self.conflict:
            raise PersistenceConflict
        self.writes.append((function, payload))

    async def admin_record_rpc(self, function, payload):
        if function == "admin_authenticator_state":
            return self.factor
        if function == "admin_authenticator_attempt":
            step = payload["p_step"]
            if step is None or step <= self.last_step:
                return "invalid"
            self.last_step = step
            if payload["p_new_secret"]:
                self.factor = {"id": payload["p_factor"], "secret": payload["p_new_secret"]}
            return "accepted"
        self.writes.append((function, payload))
        if function == "admin_find_lab_staff":
            return {"clerk_user_id": "user_stafffixture", "reference": self.lab_reference,
                    "display_name": "Cached Reporter", "verified_email": "staff@example.test"}
        if function == "admin_create_lab":
            return payload["p_facility"]


class LabFixtureIdentity:
    def __init__(self):
        self.email = "staff@example.test"

    async def close(self):
        pass

    async def patient_identity(self, user_id):
        if user_id != "user_stafffixture":
            raise AssertionError("Unexpected Clerk identity")
        return {"display_name": "Synthetic Reporter", "verified_email": self.email}


class AdminRouteTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.repository = AdminRepository()
        self.clerk = LabFixtureIdentity()
        key = Fernet.generate_key().decode("ascii")
        self.proof = AdminTotp(key).issue_proof(
            AuthenticatedUser("user_admin", "sess_admin"), self.repository.factor["id"],
        )
        self.app = create_app(
            Settings(model_dir=Path("unused"), admin_totp_key=key),
            screening_service=object(),
            token_verifier=Verifier(),
            history_repository_factory=lambda: self.repository,
            clerk_profile_factory=lambda: self.clerk,
        )

    async def call(self, method, path, token="admin", body=None, *, verified=True):
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        if token and verified:
            headers["X-Oralyn-Admin-Proof"] = self.proof
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=self.app), base_url="http://testserver"
        ) as client:
            return await client.request(method, path, headers=headers, json=body)

    async def test_authenticator_enrollment_and_session_proof(self):
        base = "/admin/authenticator"
        self.repository.factor = None
        self.assertEqual((await self.call("GET", "/admin/doctors", verified=False)).status_code, 403)
        self.assertEqual((await self.call("POST", f"{base}/setup", "patient", verified=False)).status_code, 403)
        self.assertEqual((await self.call("POST", f"{base}/setup", "stale-admin", verified=False)).status_code, 403)
        setup = await self.call("POST", f"{base}/setup", verified=False)
        self.assertEqual(setup.status_code, 200)
        self.assertEqual(setup.headers["cache-control"], "private, no-store")
        setup = setup.json()
        self.assertTrue(base64.b64decode(setup["qr_png"]).startswith(b"\x89PNG"))
        code = totp_code(base64.b32decode(setup["manual_key"]), int(time()) // 30)
        enrollment = {"ticket": setup["ticket"], "code": code}
        self.assertEqual((await self.call("POST", f"{base}/verify", "other-session",
            enrollment, verified=False)).status_code, 409)
        result = await self.call("POST", f"{base}/verify", body=enrollment, verified=False)
        self.assertEqual(result.status_code, 200)
        self.proof = result.json()["proof"]
        self.assertNotIn(setup["manual_key"], self.repository.factor["secret"])
        self.assertEqual((await self.call("GET", "/admin/doctors")).status_code, 200)
        self.assertEqual((await self.call("GET", "/admin/doctors", "other-session")).status_code, 403)
        self.assertEqual((await self.call("POST", f"{base}/verify", body={"code": code})).status_code, 422)
        self.repository.factor = None
        self.assertEqual((await self.call("GET", "/admin/doctors")).status_code, 403)

    def test_authenticator_uses_the_standard_six_digit_algorithm(self):
        self.assertEqual(totp_code(b"12345678901234567890", 1), "287082")

    async def test_non_admins_and_revoked_admins_cannot_use_admin_routes(self):
        path = f"/admin/doctors/{self.repository.directory_id}/verification"
        for token, expected in ((None, 401), ("expired", 401), ("doctor", 403), ("patient", 403)):
            with self.subTest(token=token):
                self.assertEqual((await self.call("GET", "/admin/doctors", token)).status_code, expected)
                self.assertEqual((await self.call("PUT", path, token,
                    {"state": "verified", "expected_updated_at": VERSION})).status_code, expected)
        self.repository.role = "doctor"
        self.assertEqual((await self.call("GET", "/admin/doctors")).status_code, 403)
        self.assertEqual(self.repository.reads, [])
        self.assertEqual(self.repository.writes, [])

    async def test_admin_directory_filters_and_excludes_internal_fields(self):
        response = await self.call("GET", "/admin/doctors?state=pending&limit=5&offset=2")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["cache-control"], "private, no-store")
        self.assertFalse(response.json()["has_more"])
        self.assertNotIn("clerk_user_id", response.json()["items"][0])
        table, params = self.repository.reads[0]
        self.assertEqual(table, "doctor_profiles")
        self.assertEqual(params["limit"], "6")
        self.assertEqual(params["offset"], "2")
        self.assertEqual(params["verification_state"], "eq.pending")

    async def test_verification_requires_reason_and_uses_verified_actor(self):
        path = f"/admin/doctors/{self.repository.directory_id}/verification"
        payload = {"state": "suspended", "expected_updated_at": VERSION}
        self.assertEqual((await self.call("PUT", path, body=payload)).status_code, 422)
        self.assertEqual((await self.call("PUT", path, body={
            **payload, "reason": "Synthetic", "actor_id": "user_other",
        })).status_code, 422)
        self.assertEqual((await self.call("PUT", path, body={
            **payload, "reason": "  Synthetic  ",
        })).status_code, 204)
        function, parameters = self.repository.writes[0]
        self.assertEqual(function, "admin_change_doctor_verification")
        self.assertEqual(parameters["p_actor_id"], "user_admin")
        self.assertEqual(parameters["p_expected_updated_at"], VERSION)
        self.assertEqual(parameters["p_reason"], "Synthetic")

    async def test_fee_uses_integer_minor_units_and_stale_write_returns_conflict(self):
        path = f"/admin/doctors/{self.repository.directory_id}/fee"
        for invalid in (-1, 10.5, "50000", True):
            self.assertEqual((await self.call("PUT", path, body={
                "amount_minor": invalid, "expected_updated_at": VERSION,
            })).status_code, 422)
        self.assertEqual((await self.call("PUT", path, body={
            "amount_minor": 50050, "expected_updated_at": VERSION,
        })).status_code, 204)
        self.assertEqual(self.repository.writes[0][1]["p_fee_minor"], 50050)
        self.repository.conflict = True
        self.assertEqual((await self.call("PUT", path, body={
            "amount_minor": None, "expected_updated_at": VERSION,
        })).status_code, 409)

    async def test_patient_restriction_and_lift_are_distinct_actions(self):
        path = f"/admin/patients/{uuid4()}/restriction"
        self.assertEqual((await self.call("PUT", path, body={
            "banned": True, "expected_updated_at": VERSION,
        })).status_code, 422)
        for banned, reason in ((True, "Synthetic"), (False, None)):
            self.assertEqual((await self.call("PUT", path, body={
                "banned": banned, "reason": reason, "expected_updated_at": VERSION,
            })).status_code, 204)
        self.assertEqual([payload["p_banned"] for _, payload in self.repository.writes], [True, False])

    async def test_lab_requires_admin_and_rechecks_verified_account_before_assignment(self):
        facility = str(uuid4())
        path = f"/admin/labs/{facility}/staff"
        body = {"email": "staff@example.test", "reference": self.repository.lab_reference,
                "display_name": "Synthetic Reporter"}
        self.assertEqual((await self.call("POST", path, token="doctor", body=body)).status_code, 403)
        self.assertEqual(self.repository.writes, [])
        lookup = await self.call("POST", "/admin/labs/staff-lookup", body={"email": body["email"]})
        self.assertEqual(lookup.status_code, 200)
        self.assertNotIn("clerk_user_id", lookup.json())
        self.assertEqual(lookup.json()["display_name"], body["display_name"])
        self.clerk.email = "changed@example.test"
        self.assertEqual((await self.call("POST", path, body=body)).status_code, 409)
        self.assertTrue(all(name == "admin_find_lab_staff" for name, _ in self.repository.writes))
        self.clerk.email = body["email"]
        self.assertEqual((await self.call("POST", path, body=body)).status_code, 204)
        self.assertEqual(self.repository.writes[-1], ("admin_assign_lab_staff", {
            "p_actor_id": "user_admin", "p_facility": facility, "p_reference": self.repository.lab_reference,
            "p_email": body["email"], "p_display_name": body["display_name"],
        }))
