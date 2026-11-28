import logging
import uuid

from fastapi import FastAPI, Request

from app.api.delivery_routes import router as delivery_router
from app.api.routes import router
from app.api.telephony_routes import router as telephony_router
from app.api.workspace_routes import router as workspace_router
from app.core.errors import register_error_handlers

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")


def create_app() -> FastAPI:
    app = FastAPI(
        title="AUDIRE",
        version="0.6.0",
        description="Phase 6: persistent delivery and interactive phone simulation. Live calls require explicit safety gates.",
    )
    register_error_handlers(app)

    @app.middleware("http")
    async def request_id(request: Request, call_next):
        request.state.request_id = str(uuid.uuid4())
        response = await call_next(request)
        response.headers["X-Request-ID"] = request.state.request_id
        return response

    app.include_router(router)
    app.include_router(workspace_router)
    app.include_router(delivery_router)
    app.include_router(telephony_router)
    return app


app = create_app()
