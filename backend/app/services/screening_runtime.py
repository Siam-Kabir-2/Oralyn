"""Initialize the existing screening engine only where it is needed."""

import logging

from fastapi import HTTPException, Request
from starlette.concurrency import run_in_threadpool
from app.services.screening_metrics import measure

logger = logging.getLogger(__name__)


def load_screening_service(settings):
    from app.ai.checkpoints import resolve_checkpoint_directory

    with measure(settings.screening_metrics, "oralyn_model_load"):
        model_dir = resolve_checkpoint_directory(settings)
        from app.ai.gradcam import GradCamRenderer
        from app.ai.models import ModelInference
        from app.services.screening import ScreeningService

        inference = ModelInference.load(model_dir)
        return ScreeningService(
            inference, GradCamRenderer(inference),
            serialize=settings.lazy_screening, metrics=settings.screening_metrics,
        )


async def require_screening_service(request: Request):
    state = request.app.state
    if state.screening_service is not None:
        return state.screening_service
    if state.screening_loader is not None:
        try:
            return await run_in_threadpool(state.screening_loader)
        except Exception as error:
            logger.error("screening_startup_failed error_type=%s", type(error).__name__)
    raise HTTPException(status_code=503, detail="Screening models are unavailable.")
