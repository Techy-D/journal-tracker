import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from postgrest.exceptions import APIError

from app.api.v1 import auth, habits, journal
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    debug=settings.debug,
)

app.include_router(auth.router, prefix=settings.api_v1_prefix)
app.include_router(journal.router, prefix=settings.api_v1_prefix)
app.include_router(habits.router, prefix=settings.api_v1_prefix)


@app.exception_handler(APIError)
def database_error_handler(request: Request, exc: APIError) -> JSONResponse:
    """Hide database error details from clients (they are only logged)."""
    logger.error("Supabase database error: %s", exc)
    return JSONResponse(status_code=500, content={"detail": "Database error"})


@app.get(f"{settings.api_v1_prefix}/health", tags=["Health"])
def health_check() -> dict[str, str]:
    return {"status": "healthy", "message": "Journal Tracker API is running"}