"""Sandbox checkout, verified callbacks, and simulated withdrawal review."""

from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Form, HTTPException, Query, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.api.admin_routes import require_admin
from app.core.auth import AuthenticatedUser, authenticated_user
from app.persistence.supabase import CareRequestError, PersistenceUnavailable, SandboxFinanceSetupRequired, SupabaseRepository
from app.services.sslcommerz import GatewayUnavailable, InvalidGatewayPayment, SandboxGateway, checkout_url


router = APIRouter(prefix="/payments/sandbox", tags=["sandbox-payments"])
CheckoutKind = Literal["consultation", "lab"]
TransactionId = Annotated[str, Form(pattern=r"^[a-f0-9]{30}$")]
ValidationId = Annotated[str, Form(pattern=r"^[A-Za-z0-9_-]{1,50}$")]
NO_CACHE = {"Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer"}


class CheckoutTarget(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: CheckoutKind
    target_id: UUID
    doctor_directory_id: UUID | None = None
    consent_to_share: bool = False


class CheckoutRequest(CheckoutTarget):
    expected_amount_minor: int = Field(strict=True, ge=1000, le=50000000)


class WithdrawalRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_id: UUID
    amount_minor: int = Field(strict=True, ge=1000, le=50000000)


class WithdrawalDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    state: Literal["approved", "rejected"]
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=240)] | None = None


@dataclass(frozen=True)
class Payments:
    repository: SupabaseRepository
    gateway: SandboxGateway

    async def call(self, function: str, payload: dict):
        return await self.repository.sandbox_payment_rpc(function, payload)


def _gateway(request: Request) -> SandboxGateway:
    settings = request.app.state.settings
    return SandboxGateway(settings.sandbox_store_id, settings.sandbox_store_secret,
                          settings.sandbox_callback_origin, settings.sandbox_patient_origin)


async def _payment_repository(request: Request, response: Response) -> AsyncIterator[SupabaseRepository]:
    factory = request.app.state.history_repository_factory
    if factory is None:
        raise HTTPException(503, "Sandbox payments are unavailable")
    response.headers.update(NO_CACHE)
    try:
        repository = factory()
        try:
            yield repository
        finally:
            await repository.close()
    except CareRequestError as error:
        detail = {
            403: "Your account cannot access this sandbox payment resource",
            404: "The sandbox payment record is unavailable",
            409: "The payment or its amount changed. Refresh and try again.",
            422: "Check the sandbox payment details",
        }.get(error.status_code, "Checkout cannot proceed")
        raise HTTPException(error.status_code, detail) from None
    except SandboxFinanceSetupRequired:
        raise HTTPException(503, "sandbox_finance_setup_required") from None
    except PersistenceUnavailable:
        raise HTTPException(503, "Checkout service is temporarily unavailable") from None
    except InvalidGatewayPayment:
        raise HTTPException(422, "The gateway payment could not be verified") from None
    except GatewayUnavailable:
        raise HTTPException(502, "The sandbox gateway could not complete the request") from None


PaymentRepository = Annotated[SupabaseRepository, Depends(_payment_repository)]


def _configured_payments(request: Request, repository: PaymentRepository) -> Payments:
    gateway = _gateway(request)
    if not gateway.configured:
        raise HTTPException(503, "Sandbox checkout is not configured")
    return Payments(repository, gateway)


ConfiguredPayments = Annotated[Payments, Depends(_configured_payments)]
Session = Annotated[AuthenticatedUser, Depends(authenticated_user)]


async def _reserve(payments: Payments, target: CheckoutTarget, patient_id: str, expected_minor: int | None = None):
    if (target.kind == "consultation") != (target.doctor_directory_id is not None):
        raise HTTPException(422, "Select a doctor for consultation checkout")
    return await payments.call("sandbox_reserve_checkout", {
        "p_patient": patient_id,
        "p_kind": target.kind,
        "p_target": str(target.target_id),
        "p_doctor_directory": str(target.doctor_directory_id) if target.doctor_directory_id else None,
        "p_consent": target.consent_to_share,
        "p_quote_only": expected_minor is None,
        "p_expected_minor": expected_minor,
    })


def _receipt(record: dict) -> dict:
    return {key: record[key] for key in ("id", "kind", "state", "amount_minor", "currency", "checkout_url")
            if key in record}


@router.post("/quote")
async def checkout_quote(target: CheckoutTarget, identity: Session, payments: ConfiguredPayments):
    record = await _reserve(payments, target, identity.user_id)
    return {"amount_minor": record["amount_minor"], "currency": record["currency"]}


@router.post("/checkout")
async def start_checkout(target: CheckoutRequest, identity: Session, payments: ConfiguredPayments):
    record = await _reserve(payments, target, identity.user_id, target.expected_amount_minor)
    if record.get("created"):
        url = await payments.gateway.start(record["transaction_id"], record["amount_minor"])
        record = await payments.call("sandbox_publish_checkout", {"p_intent": record["id"], "p_url": url})
    if record.get("checkout_url"):
        checkout_url(record["checkout_url"])
    return _receipt(record)


@router.get("/checkout/{payment_id}")
async def checkout_status(payment_id: UUID, identity: Session, repository: PaymentRepository, request: Request):
    record = await repository.sandbox_payment_rpc("sandbox_checkout_status", {
        "p_patient": identity.user_id, "p_intent": str(payment_id),
    })
    receipt = _receipt(record)
    if receipt.get("checkout_url"):
        receipt["checkout_url"] = checkout_url(receipt["checkout_url"]) if _gateway(request).configured else None
    return receipt


async def _verify(payments: Payments, transaction_id: str, validation_id: str):
    existing = await payments.call("sandbox_callback_status", {
        "p_transaction": transaction_id, "p_validation": validation_id,
    })
    if existing is not None:
        return existing
    proof = await payments.gateway.validate(transaction_id, validation_id)
    return await payments.call("sandbox_settle_checkout", {
        "p_transaction": proof.transaction_id,
        "p_validation": proof.validation_id,
        "p_minor": proof.amount_minor,
        "p_currency": proof.currency,
        "p_high_risk": proof.high_risk,
    })


@router.post("/ipn", status_code=204)
async def payment_notification(tran_id: TransactionId, val_id: ValidationId, payments: ConfiguredPayments) -> None:
    await _verify(payments, tran_id, val_id)


@router.post("/success")
async def payment_success(tran_id: TransactionId, val_id: ValidationId, payments: ConfiguredPayments):
    result = await _verify(payments, tran_id, val_id)
    payment_id = UUID(result["id"])
    return RedirectResponse(f"{payments.gateway.patient_origin}/patient?checkout={payment_id}",
                            status_code=303, headers=NO_CACHE)


@router.post("/return")
async def payment_return(request: Request):
    gateway = _gateway(request)
    if not gateway.configured:
        raise HTTPException(503, "Sandbox checkout is not configured")
    # The browser's failure/cancel notification has no authority to change payment state.
    return RedirectResponse(f"{gateway.patient_origin}/patient", status_code=303, headers=NO_CACHE)


@router.get("/doctor/earnings")
async def doctor_earnings(identity: Session, repository: PaymentRepository):
    return await repository.sandbox_payment_rpc("sandbox_doctor_earnings", {"p_actor": identity.user_id})


@router.post("/doctor/withdrawals", status_code=201)
async def request_withdrawal(payload: WithdrawalRequest, identity: Session, repository: PaymentRepository):
    return await repository.sandbox_payment_rpc("sandbox_request_withdrawal", {
        "p_actor": identity.user_id, "p_request": str(payload.request_id), "p_amount": payload.amount_minor,
    })


@router.get("/admin/finance", dependencies=[Depends(require_admin)])
async def admin_finance(identity: Session, repository: PaymentRepository,
                        offset: Annotated[int, Query(ge=0, le=2147483647)] = 0):
    return await repository.sandbox_payment_rpc("sandbox_admin_finance", {
        "p_actor": identity.user_id, "p_offset": offset,
    })


@router.get("/admin/finance/{section}", dependencies=[Depends(require_admin)])
async def admin_finance_page(
    section: Literal["balances", "withdrawals", "ledger"], identity: Session, repository: PaymentRepository,
    filter_by: Annotated[Literal["all", "pending", "approved", "rejected", "consultation", "lab", "held"],
                         Query(alias="filter")] = "all",
    offset: Annotated[int, Query(ge=0, le=2147483647)] = 0,
):
    return await repository.sandbox_payment_rpc("sandbox_admin_finance_page", {
        "p_actor": identity.user_id, "p_section": section, "p_filter": filter_by, "p_offset": offset,
    })


@router.put("/admin/withdrawals/{request_id}", dependencies=[Depends(require_admin)])
async def resolve_withdrawal(
    request_id: UUID, payload: WithdrawalDecision, identity: Session, repository: PaymentRepository,
):
    if payload.state == "rejected" and payload.reason is None:
        raise HTTPException(422, "A rejection reason is required")
    return await repository.sandbox_payment_rpc("sandbox_resolve_withdrawal", {
        "p_actor": identity.user_id, "p_request": str(request_id),
        "p_state": payload.state, "p_reason": payload.reason,
    })
