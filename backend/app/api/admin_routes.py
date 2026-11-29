"""Web administration backed by the current Clerk subject and database role."""

from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.core.auth import AuthenticatedUser, authenticated_user
from app.persistence.supabase import CareRequestError, PersistenceConflict, PersistenceUnavailable, SupabaseRepository
from app.services.clerk_profile import ClerkProfileUnavailable


router = APIRouter(prefix="/admin", tags=["administration"])
VerificationState = Literal["pending", "verified", "rejected", "suspended"]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=240)]
LabName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
LabEmail = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=320,
                                           pattern=r"^[^@\s]+@[^@\s]+$")]
Item = TypeVar("Item")


class Page(BaseModel, Generic[Item]):
    items: list[Item]
    has_more: bool


class AdminDoctor(BaseModel):
    directory_id: UUID
    display_name: str
    specialization: str
    qualification: str
    registration_reference: str
    workplace: str | None
    verification_state: VerificationState
    consultation_fee_minor: int | None
    updated_at: datetime


class PatientIdentity(BaseModel):
    display_name: str | None
    verified_email: str | None


class AdminPatient(BaseModel):
    admin_reference: UUID
    is_banned: bool
    created_at: datetime
    updated_at: datetime
    patient_profiles: PatientIdentity | None


class AdminEvent(BaseModel):
    id: UUID
    actor_reference: UUID
    target_reference: UUID
    event_kind: str
    reason: str | None
    consultation_fee_minor: int | None
    created_at: datetime


class AdminChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_updated_at: AwareDatetime


class VerificationChange(AdminChange):
    state: Literal["verified", "rejected", "suspended"]
    reason: Reason | None = None

    @model_validator(mode="after")
    def require_reason(self):
        if self.state in ("rejected", "suspended") and self.reason is None:
            raise ValueError("An administrative reason is required")
        return self


class RestrictionChange(AdminChange):
    banned: bool = Field(strict=True)
    reason: Reason | None = None

    @model_validator(mode="after")
    def require_reason(self):
        if self.banned and self.reason is None:
            raise ValueError("An administrative reason is required")
        return self


class FeeChange(AdminChange):
    amount_minor: int | None = Field(strict=True, ge=0, le=2_147_483_647)


class LabFacility(BaseModel):
    id: UUID
    name: str
    active: bool


class LabStaffMember(BaseModel):
    id: UUID
    display_name: str
    verified_email: str | None


class LabStaffCandidate(BaseModel):
    reference: UUID
    display_name: str | None
    verified_email: str


class NewLabFacility(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_id: UUID
    name: LabName


class LabStaffLookup(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: LabEmail


class AssignLabStaff(LabStaffLookup):
    reference: UUID
    display_name: LabName


class RemoveLabStaff(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: Reason


@dataclass(frozen=True)
class AdminContext:
    repository: SupabaseRepository
    actor_id: str


async def require_admin(
    request: Request, response: Response,
    identity: AuthenticatedUser = Depends(authenticated_user),
) -> AsyncIterator[AdminContext]:
    factory = request.app.state.history_repository_factory
    if factory is None:
        raise HTTPException(503, "Admin service is temporarily unavailable")
    try:
        repository = factory()
        try:
            profile = await repository.identity_profile(request.state.session_token, identity.user_id)
            if profile["application_role"] != "admin":
                raise HTTPException(403, "Admin account required")
            response.headers["Cache-Control"] = "private, no-store"
            yield AdminContext(repository, identity.user_id)
        finally:
            await repository.close()
    except PersistenceUnavailable:
        raise HTTPException(503, "Admin service is temporarily unavailable") from None


Admin = Annotated[AdminContext, Depends(require_admin)]
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]


async def _page(admin: AdminContext, table: str, params: dict[str, str], limit: int, offset: int):
    items = await admin.repository.list_admin_rows(table, {
        **params, "limit": str(limit + 1), "offset": str(offset),
    })
    return {"items": items[:limit], "has_more": len(items) > limit}


@router.get("/doctors", response_model=Page[AdminDoctor])
async def list_doctors(
    admin: Admin, limit: Limit = 25, offset: Offset = 0, state: VerificationState | None = None,
):
    params = {
        "select": "directory_id,display_name,specialization,qualification,registration_reference,"
                  "workplace,verification_state,consultation_fee_minor,updated_at",
        "order": "display_name.asc,directory_id.asc",
    }
    if state is not None:
        params["verification_state"] = f"eq.{state}"
    return await _page(admin, "doctor_profiles", params, limit, offset)


@router.get("/patients", response_model=Page[AdminPatient])
async def list_patients(
    admin: Admin, limit: Limit = 25, offset: Offset = 0, banned: bool | None = None,
):
    params = {
        "select": "admin_reference,is_banned,created_at,updated_at,patient_profiles(display_name,verified_email)",
        "application_role": "eq.patient",
        "order": "created_at.desc,admin_reference.asc",
    }
    if banned is not None:
        params["is_banned"] = "eq.true" if banned else "eq.false"
    return await _page(admin, "profiles", params, limit, offset)


@router.get("/activity", response_model=Page[AdminEvent])
async def list_activity(admin: Admin, limit: Limit = 25, offset: Offset = 0):
    return await _page(admin, "admin_audit_events", {
        "select": "id,actor_reference,target_reference,event_kind,reason,consultation_fee_minor,created_at",
        "order": "created_at.desc,id.asc",
    }, limit, offset)


async def _change(admin: AdminContext, function: str, payload: dict) -> None:
    try:
        await admin.repository.change_admin_record(function, {"p_actor_id": admin.actor_id, **payload})
    except PermissionError:
        raise HTTPException(403, "Admin account required") from None
    except LookupError:
        raise HTTPException(404, "Admin record not found") from None
    except PersistenceConflict:
        raise HTTPException(409, "Record changed or the action is unavailable. Refresh and try again.") from None
    except CareRequestError:
        raise HTTPException(422, "Check the Admin record details") from None


@router.put("/doctors/{directory_id}/verification", status_code=204)
async def change_verification(directory_id: UUID, change: VerificationChange, admin: Admin) -> None:
    await _change(admin, "admin_change_doctor_verification", {
        "p_directory_id": str(directory_id), "p_expected_updated_at": change.expected_updated_at.isoformat(),
        "p_state": change.state, "p_reason": change.reason,
    })


@router.put("/doctors/{directory_id}/fee", status_code=204)
async def change_fee(directory_id: UUID, change: FeeChange, admin: Admin) -> None:
    await _change(admin, "admin_change_doctor_fee", {
        "p_directory_id": str(directory_id), "p_expected_updated_at": change.expected_updated_at.isoformat(),
        "p_fee_minor": change.amount_minor,
    })


@router.put("/patients/{reference}/restriction", status_code=204)
async def change_restriction(reference: UUID, change: RestrictionChange, admin: Admin) -> None:
    await _change(admin, "admin_change_patient_restriction", {
        "p_reference": str(reference), "p_expected_updated_at": change.expected_updated_at.isoformat(),
        "p_banned": change.banned, "p_reason": change.reason,
    })


async def _lab_rpc(admin: AdminContext, function: str, payload: dict):
    try:
        return await admin.repository.admin_record_rpc(function, {"p_actor_id": admin.actor_id, **payload})
    except PermissionError:
        raise HTTPException(403, "Admin account required") from None
    except LookupError:
        raise HTTPException(404, "Lab facility or staff account was not found") from None
    except PersistenceConflict:
        raise HTTPException(409, "The account or facility is unavailable for this action") from None
    except CareRequestError:
        raise HTTPException(422, "Check the Lab facility or staff details") from None


async def _lab_page(admin: AdminContext, function: str, limit: int, offset: int, **params):
    rows = await _lab_rpc(admin, function, {**params, "p_limit": limit, "p_offset": offset})
    return {"items": rows[:limit], "has_more": len(rows) > limit}


@router.get("/labs", response_model=Page[LabFacility])
async def list_labs(admin: Admin, limit: Limit = 25, offset: Offset = 0):
    return await _lab_page(admin, "admin_list_labs", limit, offset)


@router.post("/labs", status_code=201)
async def create_lab(payload: NewLabFacility, admin: Admin):
    facility_id = await _lab_rpc(admin, "admin_create_lab", {
        "p_facility": str(payload.request_id), "p_name": payload.name,
    })
    return {"id": facility_id}


async def _find_lab_staff(admin: AdminContext, request: Request, email: str):
    candidate = await _lab_rpc(admin, "admin_find_lab_staff", {"p_email": email})
    factory = request.app.state.clerk_profile_factory
    if factory is None:
        raise HTTPException(503, "Verified account lookup is unavailable")
    try:
        clerk = factory()
        try:
            identity = await clerk.patient_identity(candidate["clerk_user_id"])
        finally:
            await clerk.close()
    except ClerkProfileUnavailable:
        raise HTTPException(503, "Verified account lookup is temporarily unavailable") from None
    verified_email = identity["verified_email"]
    if not verified_email or verified_email.casefold() != email.casefold():
        raise HTTPException(409, "The verified email changed. Ask the account holder to sign in again.")
    return {**candidate, "verified_email": verified_email, "display_name": identity["display_name"]}


@router.post("/labs/staff-lookup", response_model=LabStaffCandidate)
async def find_lab_staff(payload: LabStaffLookup, request: Request, admin: Admin):
    return await _find_lab_staff(admin, request, payload.email)


@router.get("/labs/{facility_id}/staff", response_model=Page[LabStaffMember])
async def list_lab_staff(facility_id: UUID, admin: Admin, limit: Limit = 25, offset: Offset = 0):
    return await _lab_page(admin, "admin_list_lab_staff", limit, offset, p_facility=str(facility_id))


@router.post("/labs/{facility_id}/staff", status_code=204)
async def assign_lab_staff(facility_id: UUID, payload: AssignLabStaff, request: Request, admin: Admin) -> None:
    candidate = await _find_lab_staff(admin, request, payload.email)
    if UUID(candidate["reference"]) != payload.reference:
        raise HTTPException(409, "The Lab staff account changed. Find the account again.")
    await _lab_rpc(admin, "admin_assign_lab_staff", {
        "p_facility": str(facility_id), "p_reference": str(payload.reference),
        "p_email": candidate["verified_email"], "p_display_name": payload.display_name,
    })


@router.put("/labs/{facility_id}/staff/{membership_id}/removal", status_code=204)
async def remove_lab_staff(
    facility_id: UUID, membership_id: UUID, payload: RemoveLabStaff, admin: Admin,
) -> None:
    await _lab_rpc(admin, "admin_remove_lab_staff", {
        "p_facility": str(facility_id), "p_membership": str(membership_id), "p_reason": payload.reason,
    })
