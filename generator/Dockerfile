FROM python:3.11-slim-bookworm

RUN apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements-generator.txt .
RUN pip install --no-cache-dir -r requirements-generator.txt

COPY templates/ templates/
COPY primitives/ primitives/
COPY composer.py validator.py server.py ./

EXPOSE 5001
CMD ["gunicorn", "--bind", "0.0.0.0:5001", "--worker-class", "sync", "--workers", "2", "--timeout", "300", "server:app"]
