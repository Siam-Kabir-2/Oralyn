"""Case documents shared by Flutter and the Patient, Doctor, and Lab portals."""

import logging
from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from starlette.concurrency import run_in_threadpool

from app.core.auth import AuthenticatedUser, authenticated_user
from app.persistence.supabase import CareRequestError, PersistenceUnavailable, SupabaseRepository
from app.services.care_pdf import PRESCRIPTION_PDF_VERSION, render_care_pdf


router = APIRouter(tags=["care-documents"])
logger = logging.getLogger(__name__)
DocumentKind = Literal["lab-report", "prescription"]
Text160 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
Text500 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
Text1000 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
Text2000 = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]


class CareInput(BaseModel):
    model_config = ConfigDict(extra="forbid")


class LabOrder(CareInput):
    request_id: UUID
    facility_id: UUID
    test_codes: list[Text160] = Field(min_length=1, max_length=20)
    clinical_notes: Text2000 | None = None


class LabReport(CareInput):
    findings: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
    summary: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


class Medication(CareInput):
    name: Text160
    directions: Text500


class Prescription(CareInput):
    request_id: UUID
    diagnosis: Text1000
    medications: list[Medication] = Field(max_length=20)
    advice: Text2000 | None = None
    follow_up: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None


@dataclass(frozen=True)
class CareContext:
    repository: SupabaseRepository
    token: str

    async def call(self, function: str, payload: dict):
        return await self.repository.care_rpc(self.token, function, payload)


async def care_context(
    request: Request, response: Response,
    _: AuthenticatedUser = Depends(authenticated_user),
) -> AsyncIterator[CareContext]:
    factory = request.app.state.history_repository_factory
    if factory is None:
        raise HTTPException(503, "Care document service is temporarily unavailable")
    try:
        repository = factory()
        try:
            response.headers["Cache-Control"] = "private, no-store"
            yield CareContext(repository, request.state.session_token)
        finally:
            await repository.close()
    except CareRequestError as error:
        messages = {
            402: "Payment must be verified before processing this lab order.",
            403: "The requested care workspace is restricted.",
            404: "The requested care record is unavailable.",
            409: "The care record changed or the request was already submitted.",
            422: "Check the order, report, or prescription details.",
        }
        raise HTTPException(error.status_code, messages[error.status_code]) from None
    except PersistenceUnavailable:
        raise HTTPException(503, "Care document service is temporarily unavailable") from None


Care = Annotated[CareContext, Depends(care_context)]


@router.get("/screenings/{screening_id}/documents")
async def case_documents(screening_id: UUID, care: Care):
    return await care.call("care_case_documents", {"p_screening": str(screening_id)})


@router.get("/lab/catalog")
async def lab_catalog(care: Care):
    return await care.call("care_lab_catalog", {})


@router.post("/doctor/cases/{assignment_id}/lab-orders", status_code=201)
async def create_lab_order(assignment_id: UUID, order: LabOrder, care: Care):
    order_id = await care.call("care_order_lab", {
        "p_assignment": str(assignment_id), "p_request": str(order.request_id),
        "p_facility": str(order.facility_id), "p_test_codes": order.test_codes,
        "p_notes": order.clinical_notes,
    })
    return {"id": order_id}


@router.get("/lab/orders")
async def lab_queue(
    care: Care, status: Literal["ordered", "in_progress", "reported"] | None = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 25, offset: Annotated[int, Query(ge=0)] = 0,
):
    return await care.call("care_lab_queue", {
        "p_status": status, "p_limit": limit, "p_offset": offset,
    })


@router.put("/lab/orders/{order_id}/start", status_code=204)
async def start_lab_order(order_id: UUID, care: Care) -> None:
    await care.call("care_update_lab_order", {
        "p_order": str(order_id), "p_findings": None, "p_summary": None,
    })


@router.put("/lab/orders/{order_id}/report", status_code=204)
async def submit_lab_report(order_id: UUID, report: LabReport, care: Care) -> None:
    await care.call("care_update_lab_order", {
        "p_order": str(order_id), "p_findings": report.findings, "p_summary": report.summary,
    })


@router.post("/doctor/cases/{assignment_id}/prescriptions", status_code=201)
async def issue_prescription(assignment_id: UUID, prescription: Prescription, care: Care):
    prescription_id = await care.call("care_issue_prescription", {
        "p_assignment": str(assignment_id), "p_request": str(prescription.request_id),
        "p_diagnosis": prescription.diagnosis,
        "p_medications": [item.model_dump() for item in prescription.medications],
        "p_advice": prescription.advice, "p_follow_up": prescription.follow_up,
    })
    return {"id": prescription_id}


@router.get("/documents/{kind}/{document_id}/pdf")
async def download_care_pdf(kind: DocumentKind, document_id: UUID, care: Care):
    record = await care.call("care_document_source", {"p_kind": kind, "p_id": str(document_id)})
    cache_prefix = f"prescription/{PRESCRIPTION_PDF_VERSION}" if kind == "prescription" else kind
    object_path = f"{cache_prefix}/{document_id}.pdf"
    try:
        contents = await care.repository.read_care_pdf(object_path)
    except PersistenceUnavailable:
        contents = None
        logger.warning("private_care_pdf_cache_read_unavailable")
    if contents is None:
        try:
            contents = await run_in_threadpool(render_care_pdf, kind, record)
        except Exception as error:
            logger.error("care_pdf_render_failed error_type=%s", type(error).__name__)
            raise HTTPException(503, "Care document PDF is temporarily unavailable") from None
        try:
            await care.repository.cache_care_pdf(object_path, contents)
        except PersistenceUnavailable:
            logger.warning("private_care_pdf_cache_write_unavailable")
    return Response(content=contents, media_type="application/pdf", headers={
        "Content-Disposition": f'attachment; filename="oralyn-{kind}-{document_id}.pdf"',
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    })
