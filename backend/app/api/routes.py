"""Stable public routes; inference and image parsing live elsewhere."""

import logging
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from starlette.concurrency import run_in_threadpool

from app.api.upload import read_valid_image
from app.core.auth import AuthenticatedUser, authenticated_user
from app.persistence.supabase import PersistenceUnavailable
from app.services.screening_runtime import require_screening_service


logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/")
def root():
    return {"status": "online", "service": "Oralyn AI", "model": "ResNet50"}


@router.get("/health")
def health(request: Request):
    if request.app.state.screening_service is None:
        raise HTTPException(status_code=503, detail="Screening models are unavailable.")
    return {"status": "healthy"}


@router.get("/live")
def live():
    return {"status": "online"}


@router.post("/predict")
async def predict(
    request: Request,
    image: UploadFile = File(...),
    identity: AuthenticatedUser = Depends(authenticated_user),
):
    factory = request.app.state.history_repository_factory
    if factory is not None:
        try:
            repository = factory()
            try:
                if await repository.patient_is_banned(request.state.session_token, identity.user_id):
                    raise HTTPException(403, "Patient account is restricted")
            finally:
                await repository.close()
        except PersistenceUnavailable:
            raise HTTPException(503, "Screening access is temporarily unavailable") from None

    pil_image = await read_valid_image(image, request.app.state.settings)
    try:
        screening_service = await require_screening_service(request)
        return await run_in_threadpool(screening_service.screen, pil_image)
    except HTTPException:
        raise
    except Exception as error:
        logger.error("screening_failed error_type=%s", type(error).__name__)
        raise HTTPException(
            status_code=503, detail="Screening service is temporarily unavailable."
        ) from None
    finally:
        pil_image.close()
