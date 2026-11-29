"""Verify care HTTP contracts and authorization before private PDF cache access."""

import unittest
from pathlib import Path
from uuid import uuid4

import httpx
from fastapi import HTTPException

from app.core.auth import AuthenticatedUser
from app.core.config import Settings
from app.main import create_app
from app.persistence.supabase import CareRequestError


class Verifier:
    def verify(self, token):
        if token != "test-session":
            raise HTTPException(401, "Invalid session")
        return AuthenticatedUser("user_caretest", "sess_caretest")


class Repository:
    def __init__(self):
        self.calls = []
        self.objects = {}
        self.cache_reads = 0
        self.allow_pdf = True

    async def close(self):
        pass

    async def care_rpc(self, token, function, payload):
        self.calls.append((token, function, payload))
        if function == "care_document_source":
            if not self.allow_pdf:
                raise CareRequestError(404)
            return {
                "id": payload["p_id"], "issued_at": "2026-11-28T09:00:00Z",
                "patient_name": "পরীক্ষামূলক রোগী", "doctor_name": "Synthetic Doctor",
                "registration_reference": "QA-01", "diagnosis": "Synthetic <text>",
                "medications": [{"name": "Synthetic", "directions": "Fixture only."}],
            }
        if function == "care_update_lab_order":
            return None
        return payload["p_request"]

    async def read_care_pdf(self, path):
        self.cache_reads += 1
        return self.objects.get(path)

    async def cache_care_pdf(self, path, content):
        self.objects[path] = content


class CareRouteTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.repo = Repository()
        app = create_app(
            Settings(model_dir=Path("unused")), screening_service=object(),
            token_verifier=Verifier(), history_repository_factory=lambda: self.repo,
        )
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
        self.addAsyncCleanup(self.client.aclose)
        self.auth = {"Authorization": "Bearer test-session"}

    async def test_pdf_access_is_rechecked_before_serving_cached_bytes(self):
        document_id = str(uuid4())
        path = f"/documents/prescription/{document_id}/pdf"
        self.repo.objects[f"prescription/{document_id}.pdf"] = b"%PDF-previous-template"
        self.assertEqual((await self.client.get(path)).status_code, 401)
        self.assertEqual(self.repo.cache_reads, 0)
        first = await self.client.get(path, headers=self.auth)
        self.assertEqual(first.status_code, 200)
        self.assertTrue(first.content.startswith(b"%PDF"))
        self.assertNotEqual(first.content, b"%PDF-previous-template")
        self.assertEqual(first.headers["content-type"], "application/pdf")
        self.assertEqual(first.headers["cache-control"], "private, no-store")
        self.assertTrue(first.headers["content-disposition"].startswith("attachment"))
        second = await self.client.get(path, headers=self.auth)
        self.assertEqual(second.content, first.content)
        self.assertEqual(self.repo.objects[f"prescription/v2/{document_id}.pdf"], first.content)
        self.assertEqual(len(self.repo.objects), 2)
        self.repo.allow_pdf = False
        self.assertEqual((await self.client.get(path, headers=self.auth)).status_code, 404)
        self.assertEqual(self.repo.cache_reads, 2)

    async def test_doctor_order_uses_clerk_token_and_client_request_id(self):
        assignment, request_id, facility = map(str, [uuid4(), uuid4(), uuid4()])
        path = f"/doctor/cases/{assignment}/lab-orders"
        payload = {"request_id": request_id, "facility_id": facility, "test_codes": ["CYTO_EXFOL"]}
        self.assertEqual((await self.client.post(path, headers=self.auth,
            json={**payload, "doctor_id": "user_forged"})).status_code, 422)
        response = await self.client.post(path, json=payload, headers=self.auth)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json(), {"id": request_id})
        self.assertEqual(self.repo.calls, [("test-session", "care_order_lab", {
            "p_assignment": assignment, "p_request": request_id, "p_facility": facility,
            "p_test_codes": ["CYTO_EXFOL"], "p_notes": None,
        })])

    async def test_lab_report_cannot_supply_an_author(self):
        path = f"/lab/orders/{uuid4()}/report"
        payload = {"findings": "Synthetic findings", "summary": "Synthetic summary"}
        self.assertEqual((await self.client.put(path, headers=self.auth,
            json={**payload, "reporter_name": "user_forged"})).status_code, 422)
        response = await self.client.put(path, headers=self.auth, json=payload)
        self.assertEqual(response.status_code, 204)
        self.assertEqual(response.content, b"")
        self.assertEqual(self.repo.calls[-1][1], "care_update_lab_order")
        self.assertEqual(self.repo.calls[-1][2]["p_summary"], "Synthetic summary")
