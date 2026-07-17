FROM python:3.12-slim

# =========================================================
# Security
# =========================================================

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# =========================================================
# Create non-root user
# =========================================================

ARG APP_USER=appuser
ARG APP_UID=1000
ARG APP_GID=1000

RUN groupadd --gid ${APP_GID} ${APP_USER} \
    && useradd \
        --uid ${APP_UID} \
        --gid ${APP_GID} \
        --create-home \
        --shell /usr/sbin/nologin \
        ${APP_USER}

# =========================================================
# Workdir
# =========================================================

WORKDIR /app

# =========================================================
# Install Python dependencies
# =========================================================

COPY requirements.txt .

RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# =========================================================
# Copy application
# =========================================================

COPY index_markdown.py .

# =========================================================
# Permissions
# =========================================================

RUN chown -R ${APP_USER}:${APP_USER} /app

# =========================================================
# Switch to non-root user
# =========================================================

USER ${APP_USER}

# =========================================================
# Run application
# =========================================================

CMD ["python", "index_markdown.py"]
