FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PATH="/opt/venv/bin:$PATH"

WORKDIR /app

# Create a dedicated non-root user and isolated virtualenv (no pip root warning)
RUN groupadd --system appgroup && useradd --system --gid appgroup --create-home appuser \
    && python -m venv /opt/venv \
    && chown -R appuser:appgroup /opt/venv /app

COPY --chown=appuser:appgroup requirements.txt .
USER appuser
RUN pip install -r requirements.txt

COPY --chown=appuser:appgroup app ./app

EXPOSE 8000

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
