"""Expose API health without receiving camera frames or owning live sessions."""

import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException
from app.media.routes import router as media_router


class HealthResponse(BaseModel):
    status: str = "ok"
    service: str = "posterys-api"
    version: str = "0.1.0"
    contractVersion: str = "0.1.0-draft"


class ApiError(BaseModel):
    code: str
    message: str
    details: dict


def create_app() -> FastAPI:
    application = FastAPI(
        title="Posterys API",
        version="0.1.0",
        description="POST-15 health scaffold. Live frames remain on the client. Session and media endpoints are pending team integration.",
    )
    origins = os.environ.get(
        "POSTERYS_ALLOWED_ORIGINS",
        "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173,posterys://app",
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=[origin.strip() for origin in origins.split(",") if origin.strip()],
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
        allow_credentials=False,
    )

    application.include_router(media_router)
    
    @application.get("/health", response_model=HealthResponse, tags=["System"])
    async def health() -> HealthResponse:
        return HealthResponse()

    @application.exception_handler(HTTPException)
    async def http_error(_request: Request, exception: HTTPException) -> JSONResponse:
        detail = exception.detail

        if isinstance(detail, dict) and {"code", "message", "details"} <= detail.keys():
            body = detail
        else:
            code = {
                404: "NOT_FOUND",
                405: "METHOD_NOT_ALLOWED",
            }.get(exception.status_code, "HTTP_ERROR")
            body = ApiError(code=code, message=str(detail), details={}).model_dump()

        return JSONResponse(
            status_code=exception.status_code,
            content=body,
            headers=exception.headers,
        )

    return application


app = create_app()
