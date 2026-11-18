"""Patient review consent and assigned case discovery."""

from uuid import UUID
import base64

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

from app.core.auth import AuthenticatedUser, authenticated_user
from app.persistence.supabase import PersistenceConflict, PersistenceUnavailable
from app.services.case_workflow_service import CaseWorkflowService


router = APIRouter(tags=["case-management"])


class ReviewConsent(BaseModel):
    consent_to_share: bool
    preferred_doctor_directory_id: UUID | None = None


class DoctorReviewInput(BaseModel):
    expected_version: int = Field(ge=0)
    observations: str = Field(min_length=1, max_length=4000)
    recommendations: str = Field(min_length=1, max_length=4000)
    follow_up: str = Field(min_length=1, max_length=2000)
    submit: bool = False


class LabTestItem(BaseModel):
    test_code: str
    test_name: str
    fee: float = 0.0


class LabOrderInput(BaseModel):
    tests: list[LabTestItem] = Field(min_length=1)
    clinical_notes: str = ""
    waive_commission: bool = False


class MedicationItem(BaseModel):
    name: str
    dosage: str = ""
    frequency: str = ""
    instructions: str = ""


class PrescriptionCreateInput(BaseModel):
    diagnosis: str = Field(min_length=1, max_length=1000)
    medications: list[MedicationItem] = Field(default_factory=list)
    clinical_advice: str = Field(default="", max_length=2000)
    next_follow_up: str = Field(default="", max_length=500)


def _repository(request: Request):
    factory = request.app.state.history_repository_factory
    if factory is None:
        raise HTTPException(503, "Case service is temporarily unavailable")
    try:
        return factory()
    except PersistenceUnavailable:
        raise HTTPException(503, "Case service is temporarily unavailable") from None


def _unavailable():
    return HTTPException(503, "Case service is temporarily unavailable")


@router.get("/me")
async def get_my_profile(
    request: Request, identity: AuthenticatedUser = Depends(authenticated_user),
):
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        if profile.get("is_banned"):
            raise HTTPException(403, "Account has been suspended by administration")
        return profile
    except PersistenceUnavailable:
        raise _unavailable() from None
    finally:
        await repository.close()


@router.post("/screenings/{screening_id}/review-request")
async def request_doctor_review(
    screening_id: UUID, consent: ReviewConsent, request: Request,
    identity: AuthenticatedUser = Depends(authenticated_user),
):
    if not consent.consent_to_share:
        raise HTTPException(400, "Consent to share this screening is required")
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        if profile.get("is_banned"):
            raise HTTPException(403, "Account has been suspended by administration")
        if profile["application_role"] != "patient":
            raise HTTPException(403, "Patient account required")
        review = await repository.request_review(
            request.state.session_token, str(screening_id),
            str(consent.preferred_doctor_directory_id)
            if consent.preferred_doctor_directory_id else None,
        )
        return review
    except PermissionError:
        raise HTTPException(404, "Eligible screening not found") from None
    except PersistenceConflict:
        raise HTTPException(409, "Review request already exists") from None
    except PersistenceUnavailable:
        raise _unavailable() from None
    finally:
        await repository.close()


@router.get("/review-requests")
async def my_review_requests(
    request: Request, identity: AuthenticatedUser = Depends(authenticated_user),
):
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        if profile.get("is_banned"):
            raise HTTPException(403, "Account has been suspended by administration")
        if profile["application_role"] != "patient":
            raise HTTPException(403, "Patient account required")
        return {"items": await repository.list_review_requests(
            request.state.session_token
        )}
    except PersistenceUnavailable:
        raise _unavailable() from None
    finally:
        await repository.close()


@router.get("/feedback")
async def my_feedback(
    request: Request, identity: AuthenticatedUser = Depends(authenticated_user),
):
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        if profile.get("is_banned"):
            raise HTTPException(403, "Account has been suspended by administration")
        if profile["application_role"] != "patient":
            raise HTTPException(403, "Patient account required")
        return {"items": await repository.my_doctor_feedback(
            request.state.session_token
        )}
    except PersistenceUnavailable:
        raise _unavailable() from None
    finally:
        await repository.close()


@router.get("/doctor/cases")
async def assigned_cases(
    request: Request, identity: AuthenticatedUser = Depends(authenticated_user),
):
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        doctor = profile.get("doctor_profiles")
        if (profile["application_role"] != "doctor" or not doctor
                or doctor["verification_state"] != "verified"):
            raise HTTPException(403, "Verified Doctor account required")
        return {"items": await repository.list_assigned_cases(
            request.state.session_token
        )}
    except PersistenceUnavailable:
        raise _unavailable() from None
    finally:
        await repository.close()


@router.get("/doctor/cases/{assignment_id}")
async def assigned_case_detail(
    assignment_id: UUID, request: Request,
    identity: AuthenticatedUser = Depends(authenticated_user),
):
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        doctor = profile.get("doctor_profiles")
        if (profile["application_role"] != "doctor" or not doctor
                or doctor["verification_state"] != "verified"):
            raise HTTPException(403, "Verified Doctor account required")
        assignments = await repository.list_assigned_cases(request.state.session_token)
        assignment = next((item for item in assignments
                           if item["id"] == str(assignment_id)), None)
        if assignment is None:
            raise HTTPException(404, "Case not found")
        screening_id = assignment["review_requests"]["screening_id"]
        screening = await repository.get_screening(
            request.state.session_token, screening_id
        )
        if screening is None:
            raise HTTPException(404, "Case not found")
        from app.services.history import public_screening
        review = await repository.get_doctor_review(
            request.state.session_token, str(assignment_id)
        )
        await repository.record_case_access(
            request.state.session_token, str(assignment_id)
        )
        return {"assignment": assignment, "screening": public_screening(screening),
                "review": review}
    except PermissionError:
        raise HTTPException(404, "Case not found") from None
    except PersistenceUnavailable:
        raise _unavailable() from None
    finally:
        await repository.close()


@router.put("/doctor/cases/{assignment_id}/review")
async def save_review(
    assignment_id: UUID, payload: DoctorReviewInput, request: Request,
    identity: AuthenticatedUser = Depends(authenticated_user),
):
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        doctor = profile.get("doctor_profiles")
        if (profile["application_role"] != "doctor" or not doctor
                or doctor["verification_state"] != "verified"):
            raise HTTPException(403, "Verified Doctor account required")
        return await repository.save_doctor_review(
            request.state.session_token, str(assignment_id), payload.model_dump()
        )
    except PermissionError:
        raise HTTPException(404, "Case not found") from None
    except PersistenceConflict:
        raise HTTPException(409, "Review changed. Reload this case before saving.") from None
    except PersistenceUnavailable:
        raise _unavailable() from None
    finally:
        await repository.close()


@router.post("/doctor/cases/{assignment_id}/lab-order")
async def create_case_lab_order(
    assignment_id: UUID, payload: LabOrderInput, request: Request,
    identity: AuthenticatedUser = Depends(authenticated_user),
):
    """Doctor requests diagnostic tests from Lab Panel.
    Sets case status to 'waiting_for_lab_report'.
    """
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        doctor = profile.get("doctor_profiles")
        if (profile["application_role"] != "doctor" or not doctor
                or doctor["verification_state"] != "verified"):
            raise HTTPException(403, "Verified Doctor account required")

        assignments = await repository.list_assigned_cases(request.state.session_token)
        assignment = next((item for item in assignments if item["id"] == str(assignment_id)), None)
        if assignment is None:
            raise HTTPException(404, "Case not found")

        screening_id = assignment["review_requests"]["screening_id"]
        screening = await repository.get_screening(request.state.session_token, screening_id)
        patient_id = screening.get("owner_id") if screening else "patient_unknown"
        patient_name = screening.get("patient_name") if screening else "Patient"

        doctor_name = doctor.get("display_name") or "Dr. Assigned Clinician"

        order = CaseWorkflowService.create_lab_referral(
            screening_id=str(screening_id),
            case_assignment_id=str(assignment_id),
            doctor_id=str(identity.user_id),
            doctor_name=doctor_name,
            patient_id=str(patient_id),
            patient_name=patient_name,
            tests=[t.model_dump() for t in payload.tests],
            clinical_notes=payload.clinical_notes,
            waive_commission=payload.waive_commission,
        )

        return {
            "success": True,
            "order": order,
            "case_status": "waiting_for_lab_report",
            "message": "Lab order created. Patient will be notified to pay lab fees via SSLCommerz."
        }
    except PermissionError:
        raise HTTPException(404, "Case not found") from None
    except PersistenceUnavailable:
        raise _unavailable() from None
    finally:
        await repository.close()


@router.get("/doctor/cases/{assignment_id}/lab-report")
async def get_case_lab_report(
    assignment_id: UUID, request: Request,
    identity: AuthenticatedUser = Depends(authenticated_user),
):
    """Doctor views pathology report findings for the case."""
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        doctor = profile.get("doctor_profiles")
        if (profile["application_role"] != "doctor" or not doctor
                or doctor["verification_state"] != "verified"):
            raise HTTPException(403, "Verified Doctor account required")

        order = CaseWorkflowService.get_lab_order_for_case(str(assignment_id))
        if not order:
            return {
                "has_lab_order": False,
                "message": "No lab investigation requested for this case."
            }

        return {
            "has_lab_order": True,
            "order_id": order["id"],
            "order_status": order["order_status"],
            "payment_status": order["payment_status"],
            "report_findings": order.get("report_findings"),
            "report_summary": order.get("report_summary"),
            "technician_name": order.get("technician_name"),
            "completed_at": order.get("completed_at"),
            "is_ready": order["order_status"] in ("completed", "report_ready")
        }
    except PermissionError:
        raise HTTPException(404, "Case not found") from None
    except PersistenceUnavailable:
        raise _unavailable() from None
    finally:
        await repository.close()


@router.post("/doctor/cases/{assignment_id}/prescription")
async def create_prescription(
    assignment_id: UUID, payload: PrescriptionCreateInput, request: Request,
    identity: AuthenticatedUser = Depends(authenticated_user),
):
    """Doctor creates prescription, generates prescription.pdf, and resolves case."""
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        doctor = profile.get("doctor_profiles")
        if (profile["application_role"] != "doctor" or not doctor
                or doctor["verification_state"] != "verified"):
            raise HTTPException(403, "Verified Doctor account required")

        assignments = await repository.list_assigned_cases(request.state.session_token)
        assignment = next((item for item in assignments if item["id"] == str(assignment_id)), None)
        if assignment is None:
            raise HTTPException(404, "Case not found")

        screening_id = assignment["review_requests"]["screening_id"]
        screening = await repository.get_screening(request.state.session_token, screening_id)
        patient_id = screening.get("owner_id") if screening else "patient_unknown"
        patient_name = screening.get("patient_name") if screening else "Patient"

        # Check for any lab findings
        lab_order = CaseWorkflowService.get_lab_order_for_case(str(assignment_id))
        lab_summary = None
        if lab_order and lab_order.get("report_findings"):
            lab_summary = f"{lab_order.get('report_summary', '')} ({lab_order.get('report_findings', '')})"

        doctor_name = doctor.get("display_name") or "Dr. Assigned Specialist"
        doctor_title = f"{doctor.get('qualification', '')} - {doctor.get('specialization', '')}".strip(" -")
        doctor_reg = doctor.get("registration_reference") or "BMDC Verified"

        rx = CaseWorkflowService.issue_prescription(
            case_assignment_id=str(assignment_id),
            screening_id=str(screening_id),
            doctor_id=str(identity.user_id),
            doctor_name=doctor_name,
            doctor_title=doctor_title,
            doctor_reg_no=doctor_reg,
            patient_id=str(patient_id),
            patient_name=patient_name,
            diagnosis=payload.diagnosis,
            medications=[m.model_dump() for m in payload.medications],
            clinical_advice=payload.clinical_advice,
            next_follow_up=payload.next_follow_up,
            lab_findings=lab_summary,
        )

        return {
            "success": True,
            "prescription_id": rx["id"],
            "case_status": "resolved",
            "pdf_filename": rx["pdf_filename"],
            "message": "Prescription generated and signed. Case is now marked as resolved."
        }
    except PermissionError:
        raise HTTPException(404, "Case not found") from None
    except PersistenceUnavailable:
        raise _unavailable() from None
    finally:
        await repository.close()


@router.get("/screenings/{screening_id}/prescription")
async def get_patient_prescription(
    screening_id: UUID, request: Request,
    identity: AuthenticatedUser = Depends(authenticated_user),
):
    """Patient retrieves completed prescription."""
    rx = CaseWorkflowService.get_prescription(str(screening_id))
    if not rx:
        raise HTTPException(404, "Prescription not yet available for this screening.")
    return {
        "success": True,
        "prescription": {
            "id": rx["id"],
            "diagnosis": rx["diagnosis"],
            "medications": rx["medications"],
            "clinical_advice": rx["clinical_advice"],
            "next_follow_up": rx["next_follow_up"],
            "doctor_name": rx["doctor_name"],
            "created_at": rx["created_at"],
            "pdf_download_url": f"/screenings/{screening_id}/prescription.pdf"
        }
    }


@router.get("/screenings/{screening_id}/prescription.pdf")
async def download_patient_prescription_pdf(
    screening_id: UUID, request: Request,
):
    """Download the raw prescription PDF file."""
    rx = CaseWorkflowService.get_prescription(str(screening_id))
    if not rx or not rx.get("pdf_data_base64"):
        raise HTTPException(404, "Prescription PDF not found.")

    pdf_bytes = base64.b64decode(rx["pdf_data_base64"])
    filename = rx.get("pdf_filename") or f"prescription_{str(screening_id)[:8]}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'inline; filename="{filename}"'
        }
    )


class DoctorWithdrawalInput(BaseModel):
    amount: float = Field(gt=0)
    payment_method: str = Field(description="bkash, nagad, rocket, or bank")
    account_details: dict = Field(default_factory=dict)
    notes: str = ""


@router.get("/doctor/payouts/balance")
async def get_doctor_payout_balance(
    request: Request, identity: AuthenticatedUser = Depends(authenticated_user),
):
    """Doctor checks their due amount and withdrawal balance."""
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        doctor = profile.get("doctor_profiles")
        if profile["application_role"] != "doctor" or not doctor:
            raise HTTPException(403, "Doctor account required")
        balance = CaseWorkflowService.get_doctor_balance(str(identity.user_id))
        return balance
    finally:
        await repository.close()


@router.post("/doctor/payouts/withdraw")
async def request_doctor_payout(
    payload: DoctorWithdrawalInput, request: Request,
    identity: AuthenticatedUser = Depends(authenticated_user),
):
    """Doctor requests a withdrawal via bkash, nagad, rocket, or bank."""
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        doctor = profile.get("doctor_profiles")
        if profile["application_role"] != "doctor" or not doctor:
            raise HTTPException(403, "Doctor account required")
        doctor_name = doctor.get("display_name") or "Dr. Specialist"
        try:
            req = CaseWorkflowService.request_withdrawal(
                doctor_id=str(identity.user_id),
                doctor_name=doctor_name,
                amount=payload.amount,
                payment_method=payload.payment_method,
                account_details=payload.account_details,
                notes=payload.notes
            )
            return {
                "success": True,
                "withdrawal": req,
                "message": "Withdrawal request submitted. Admin will disburse payment."
            }
        except ValueError as err:
            raise HTTPException(400, str(err))
    finally:
        await repository.close()


@router.get("/doctor/payouts/withdrawals")
async def list_doctor_payout_requests(
    request: Request, identity: AuthenticatedUser = Depends(authenticated_user),
):
    """Doctor views their past withdrawal requests."""
    repository = _repository(request)
    try:
        profile = await repository.identity_profile(
            request.state.session_token, identity.user_id
        )
        doctor = profile.get("doctor_profiles")
        if profile["application_role"] != "doctor" or not doctor:
            raise HTTPException(403, "Doctor account required")
        items = CaseWorkflowService.get_doctor_withdrawals(str(identity.user_id))
        return {"items": items, "total": len(items)}
    finally:
        await repository.close()
