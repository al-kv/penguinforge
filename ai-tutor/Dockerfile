FROM python:3.11-slim-bookworm

RUN apt-get update && apt-get install -y curl ca-certificates && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Копируем сертификаты Минцифры
COPY russian_trusted_root_ca_pem.crt /app/
COPY russian_trusted_sub_ca_pem.crt /app/

# Создаём свой бандл сертификатов: системный cacert.pem + наши сертификаты
RUN cp /usr/local/lib/python3.11/site-packages/certifi/cacert.pem /app/custom_ca_bundle.crt && \
    echo "" >> /app/custom_ca_bundle.crt && \
    cat /app/russian_trusted_root_ca_pem.crt >> /app/custom_ca_bundle.crt && \
    echo "" >> /app/custom_ca_bundle.crt && \
    cat /app/russian_trusted_sub_ca_pem.crt >> /app/custom_ca_bundle.crt

# Указываем Python и httpx использовать этот бандл
ENV SSL_CERT_FILE=/app/custom_ca_bundle.crt

COPY main.py .

EXPOSE 5002
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "5002"]
