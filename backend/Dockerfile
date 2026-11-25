# STAGE 1: сборка зависимостей
FROM python:3.11-slim-bookworm AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y \
    gcc libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --user --no-cache-dir -r requirements.txt


# STAGE 2: финальный образ
FROM python:3.11-slim-bookworm

WORKDIR /app

# Агрессивное включение документации:
#  - Удаляем docker-clean
#  - Комментируем все path-exclude во всех конфигах dpkg
#  - После этого ставим man и индексируем базу
RUN rm -f /etc/dpkg/dpkg.cfg.d/docker-clean && \
    find /etc/dpkg/dpkg.cfg.d/ -type f -exec sed -i 's/^path-exclude/#path-exclude/g' {} + && \
    apt-get update && \
    # 2. ПЕРЕУСТАНАВЛИВАЕМ coreutils, чтобы вернулись маны для ls, cp, mv и т.д.
    apt-get install -y --reinstall coreutils && \
    # 3. Ставим всё остальное
    apt-get install -y \
    libpq5 curl postgresql-client \
    man-db manpages manpages-dev locales \
    && rm -rf /var/lib/apt/lists/* \
    && mandb -c
RUN useradd -m -u 1000 appuser && chown -R appuser:appuser /app
USER appuser

COPY --from=builder /root/.local /home/appuser/.local
ENV PATH="/home/appuser/.local/bin:${PATH}"

COPY --chown=appuser:appuser . .

COPY --chown=appuser:appuser websocat /usr/local/bin/websocat
RUN chmod +x /usr/local/bin/websocat && chmod +x wait-for-db.sh

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:5000/api/health || exit 1

ENTRYPOINT ["./wait-for-db.sh"]
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--worker-class", "gevent", "--workers", "2", "--worker-connections", "500", "--timeout", "300", "--graceful-timeout", "30", "app:app"]
