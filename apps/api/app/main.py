"""Expose health, local sessions, and consented media assessment APIs without receiving live camera frames."""

from contextlib import asynccontextmanager
import logging
import os

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException
from app.full_body.routes import router as full_body_router
from app.media.job_routes import create_media_job_router
from app.media.job_service import MediaJobService
from app.media.routes import router as media_router

from .sessions.router import create_session_router

logger = logging.getLogger(__name__)


class HealthResponse(BaseModel):
    status: str = "ok"
    service: str = "posterys-api"
    version: str = "0.1.0"
    contractVersion: str = "0.1.0-draft"


class ApiError(BaseModel):
    code: str
    message: str
    details: dict


def create_app(*, media_job_service: MediaJobService | None = None) -> FastAPI:
    job_service = media_job_service or MediaJobService()
    owns_job_service = media_job_service is None

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        try:
            yield
        finally:
            if owns_job_service:
                job_service.shutdown()

    application = FastAPI(
        title="Posterys API",
        version="0.1.0",
        description=(
            "Local session and consented media assessment API. "
            "Live camera frames remain on the client. Authentication and durable storage are pending."
        ),
        lifespan=lifespan,
    )
    origins = os.environ.get(
        "POSTERYS_ALLOWED_ORIGINS",
        "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173,posterys://app",
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=[origin.strip() for origin in origins.split(",") if origin.strip()],
        allow_methods=["GET", "POST", "PUT"],
        allow_headers=["Content-Type"],
        allow_credentials=False,
    )

    application.include_router(media_router)
    application.include_router(create_media_job_router(job_service))
    application.include_router(full_body_router)
    application.include_router(create_session_router())

    application.state.media_job_service = job_service

    @application.get("/health", response_model=HealthResponse, tags=["System"])
    async def health() -> HealthResponse:
        return HealthResponse()

    @application.exception_handler(RequestValidationError)
    async def validation_error(_request: Request, _exception: RequestValidationError) -> JSONResponse:
        return JSONResponse(status_code=422, content=ApiError(
            code="VALIDATION_ERROR", message="Invalid request", details={}
        ).model_dump())

    @application.exception_handler(HTTPException)
    async def http_error(_request: Request, exception: HTTPException) -> JSONResponse:
        detail = exception.detail

        if isinstance(detail, dict) and {"code", "message", "details"} <= detail.keys():
            body = detail
        else:
            code = {
                404: "NOT_FOUND",
                405: "METHOD_NOT_ALLOWED",
                409: "CONFLICT",
            }.get(exception.status_code, "HTTP_ERROR")
            body = ApiError(code=code, message=str(detail), details={}).model_dump()

        return JSONResponse(
            status_code=exception.status_code,
            content=body,
            headers=exception.headers,
        )

    @application.exception_handler(Exception)
    async def unexpected_error(_request: Request, _exception: Exception) -> JSONResponse:
        logger.exception("Unhandled server exception")
        return JSONResponse(
            status_code=500,
            content=ApiError(
                code="INTERNAL_ERROR",
                message="An unexpected server error occurred.",
                details={},
            ).model_dump(),
        )

    return application


app = create_app()
