"""ASGI application factory shared by local and deployed services."""

import logging
from contextlib import asynccontextmanager
from threading import Lock

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.admin_routes import router as admin_router
from app.api.care_routes import router as care_router
from app.api.payment_routes import router as payment_router
from app.api.routes import router
from app.api.history_routes import router as history_router
from app.api.case_routes import router as case_router
from app.api.doctor_onboarding_routes import router as doctor_onboarding_router
from app.api.message_routes import router as message_router
from app.api.screening_upload_routes import router as screening_upload_router
from app.api.upload import RequestSizeLimitMiddleware
from app.core.config import Settings
from app.core.auth import ClerkTokenVerifier
from app.services.screening_runtime import load_screening_service
from app.persistence.supabase import SupabaseRepository
from app.services.clerk_profile import ClerkProfileClient


logger = logging.getLogger(__name__)


def create_app(
    settings: Settings | None = None, screening_service=None, token_verifier=None,
    history_repository_factory=None, clerk_profile_factory=None,
) -> FastAPI:
    settings = settings or Settings.from_environment()
    model_lock = Lock()

    def load_models():
        with model_lock:
            if application.state.screening_service is None:
                application.state.screening_service = load_screening_service(settings)
            return application.state.screening_service

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        if application.state.token_verifier is None:
            if not settings.clerk_issuer:
                raise RuntimeError("CLERK_ISSUER is not configured")
            application.state.token_verifier = ClerkTokenVerifier(
                settings.clerk_issuer, settings.clerk_authorized_parties,
                settings.clerk_audience,
            )
        if not settings.lazy_screening and application.state.screening_service is None:
            try:
                load_models()
            except Exception as error:
                logger.error("model_startup_failed error_type=%s", type(error).__name__)
                raise RuntimeError("Screening models could not be initialized") from None
        yield

    application = FastAPI(
        title="Oralyn AI API", version="1.0", lifespan=lifespan, root_path=settings.api_root_path
    )
    application.state.settings = settings
    application.state.screening_service = screening_service
    application.state.screening_loader = load_models if settings.lazy_screening else None
    application.state.token_verifier = token_verifier
    application.state.history_repository_factory = (
        history_repository_factory
        if history_repository_factory is not None
        else (
            (lambda: SupabaseRepository(settings))
            if settings.persistence_configured
            else None
        )
    )
    application.state.clerk_profile_factory = (
        clerk_profile_factory if clerk_profile_factory is not None
        else ((lambda: ClerkProfileClient(settings.clerk_secret_key))
              if settings.clerk_secret_key else None)
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.web_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-Oralyn-Admin-Proof"],
    )
    application.add_middleware(
        RequestSizeLimitMiddleware, max_request_bytes=settings.max_request_bytes
    )
    application.include_router(router)
    application.include_router(history_router)
    application.include_router(screening_upload_router)
    application.include_router(case_router)
    application.include_router(doctor_onboarding_router)
    application.include_router(message_router)
    application.include_router(admin_router)
    application.include_router(care_router)
    application.include_router(payment_router)
    return application


app = create_app()
