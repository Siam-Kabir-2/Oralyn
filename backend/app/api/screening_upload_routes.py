"""Authorize direct private uploads and process them under the same Clerk session."""

import json
import logging
from datetime import datetime, timedelta, timezone
from typing import Annotated
from uuid import UUID, uuid4

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from app.api.history_routes import IDEMPOTENCY_PATTERN, _repository, _unavailable
from app.api.private_files import private_file
from app.api.upload import TOO_LARGE_DETAIL, validate_image_payload
from app.core.auth import AuthenticatedUser, authenticated_user
from app.persistence.supabase import PatientRestricted, PersistenceConflict, PersistenceUnavailable
from app.services.history import ScreeningHistoryService, public_screening
from app.services.screening_runtime import require_screening_service


logger = logging.getLogger(__name__)
router = APIRouter(prefix="/screenings/uploads", tags=["screening-history"])
Identity = Annotated[AuthenticatedUser, Depends(authenticated_user)]
TICKET_AUDIENCE = "oralyn-screening-upload"


class UploadRequest(BaseModel):
    byte_size: int = Field(gt=0, strict=True)
    idempotency_key: str | None = Field(default=None, max_length=128)


class CompleteUpload(BaseModel):
    ticket: str = Field(min_length=1, max_length=2048)


def _key(request: Request) -> str:
    key = request.app.state.settings.upload_ticket_key
    if not key:
        raise HTTPException(404, "Direct screening uploads are unavailable")
    return key


def _claims(ticket: str, key: str, identity: AuthenticatedUser):
    try:
        claims = jwt.decode(
            ticket, key, algorithms=["HS256"], audience=TICKET_AUDIENCE,
            subject=identity.user_id, options={"require": ["exp", "sub", "sid", "jti", "size"]},
        )
        if claims["sid"] != identity.session_id:
            raise ValueError
        return UUID(claims["jti"]).hex, claims["size"], claims.get("idempotency_key")
    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(403, "Invalid or expired screening upload") from None


async def _check_patient(repository, token: str, identity: AuthenticatedUser):
    if await repository.patient_is_banned(token, identity.user_id):
        raise HTTPException(403, "Patient account is restricted")


async def _remove_staged_image(repository, object_path: str):
    try:
        await repository.delete_screening_upload(object_path)
    except PersistenceUnavailable:
        logger.warning("screening_staging_cleanup_failed")


@router.post("")
async def create_upload(
    payload: UploadRequest, request: Request, response: Response, identity: Identity,
):
    key = _key(request)
    if payload.byte_size > request.app.state.settings.max_image_bytes:
        raise HTTPException(413, TOO_LARGE_DETAIL)
    if payload.idempotency_key is not None and not IDEMPOTENCY_PATTERN.fullmatch(payload.idempotency_key):
        raise HTTPException(400, "Invalid idempotency key")
    response.headers["Cache-Control"] = "private, no-store"
    repository = _repository(request)
    try:
        token = request.state.session_token
        await _check_patient(repository, token, identity)
        if payload.idempotency_key is not None:
            existing = await repository.find_by_idempotency(token, payload.idempotency_key)
            if existing is not None:
                return {"saved": public_screening(existing)}
        object_path = uuid4().hex
        url = await repository.sign_screening_upload(object_path)
        ticket = jwt.encode(
            {
                "aud": TICKET_AUDIENCE,
                "sub": identity.user_id,
                "sid": identity.session_id,
                "jti": object_path,
                "exp": datetime.now(timezone.utc) + timedelta(minutes=15),
                "size": payload.byte_size,
                "idempotency_key": payload.idempotency_key,
            },
            key, algorithm="HS256",
        )
        return {"upload_url": url, "ticket": ticket}
    except PersistenceUnavailable:
        raise _unavailable() from None
    finally:
        await repository.close()


@router.post("/complete")
async def complete_upload(payload: CompleteUpload, request: Request, identity: Identity):
    object_path, size, idempotency_key = _claims(payload.ticket, _key(request), identity)
    settings = request.app.state.settings
    if not 0 < size <= settings.max_image_bytes:
        raise HTTPException(413, TOO_LARGE_DETAIL)
    repository = _repository(request)
    token = request.state.session_token
    try:
        await _check_patient(repository, token, identity)
        if idempotency_key is not None:
            existing = await repository.find_by_idempotency(token, idempotency_key)
            if existing is not None:
                await _remove_staged_image(repository, object_path)
                return private_file(json.dumps(public_screening(existing)).encode(), "application/json")
        try:
            contents = await repository.read_screening_upload(object_path, size)
            if contents is None:
                raise HTTPException(409, "The screening image has not been uploaded")
            validated = await run_in_threadpool(validate_image_payload, contents, settings)
        except ValueError:
            await _remove_staged_image(repository, object_path)
            raise HTTPException(400, "Uploaded image size does not match the request") from None
        except HTTPException as error:
            if error.status_code in (400, 413):
                await _remove_staged_image(repository, object_path)
            raise
        try:
            screening = await require_screening_service(request)
            if idempotency_key is None:
                result = await run_in_threadpool(screening.screen, validated.image)
            else:
                result = await ScreeningHistoryService(repository, screening).save(
                    owner_id=identity.user_id, token=token,
                    idempotency_key=idempotency_key, validated_image=validated,
                )
        finally:
            validated.image.close()
        await _remove_staged_image(repository, object_path)
        return private_file(json.dumps(result).encode(), "application/json")
    except HTTPException:
        raise
    except PatientRestricted:
        raise HTTPException(403, "Patient account is restricted") from None
    except PersistenceConflict:
        raise HTTPException(409, "Save request conflicted. Retry safely.") from None
    except PersistenceUnavailable:
        raise _unavailable() from None
    except Exception as error:
        logger.error("staged_screening_failed error_type=%s", type(error).__name__)
        raise _unavailable() from None
    finally:
        await repository.close()
