FROM python:3.13-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /workspace/backend
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ .
RUN chmod -R a+rX /workspace/backend \
    && useradd --uid 10001 --create-home audire \
    && mkdir -p /var/lib/audire/audio \
    && chown -R audire:audire /var/lib/audire

FROM base AS test
COPY backend/requirements-dev.txt .
RUN pip install --no-cache-dir -r requirements-dev.txt
COPY tests/ /workspace/tests/
RUN chmod -R a+rX /workspace/tests
USER audire

FROM base AS runtime
USER audire
EXPOSE 8000
CMD ["sh", "-c", "python -m app.db.initialize && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --no-access-log"]
