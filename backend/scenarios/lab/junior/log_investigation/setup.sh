#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: log_investigation"
mkdir -p /var/log
rm -f /var/log/app.log /home/sandbox/report.txt

python3 <<'PYEOF'
import random
from datetime import datetime, timedelta

random.seed(42)  # детерминированный лог

services = [
    "auth-service",
    "payment-service",
    "notification-service",
    "api-gateway",
    "user-service",
]

info_messages = {
    "auth-service": ["User login successful", "Token refreshed", "Logout"],
    "payment-service": ["Payment initiated", "Payment captured", "Refund issued"],
    "notification-service": ["Email queued", "Push sent", "SMS delivered"],
    "api-gateway": ["Request routed", "Rate limit ok", "Health check passed"],
    "user-service": ["Profile fetched", "Settings updated", "Avatar uploaded"],
}

warn_messages = {
    "auth-service": ["Slow token refresh: 800ms", "Retry login attempt"],
    "payment-service": ["Slow response: 1500ms", "Upstream latency: 900ms"],
    "notification-service": ["Queue backlog: 250", "Retry push"],
    "api-gateway": ["Upstream 502 retry", "Timeout on /api/orders"],
    "user-service": ["Cache miss", "DB slow query: 700ms"],
}

# Топ-ошибка от payment-service
top_error = "Connection refused to db-payments:5432"
misc_errors = [
    "Timeout on /api/checkout",
    "Upstream returned 503",
    "Null pointer in handler",
    "Rate limit exceeded",
]

base_time = datetime(2026, 2, 15, 3, 14, 1)
lines = []

# 850 INFO + 100 WARN
for i in range(850):
    svc = random.choice(services)
    msg = random.choice(info_messages[svc])
    t = base_time + timedelta(seconds=i)
    lines.append(f"{t.strftime('%Y-%m-%d %H:%M:%S')} INFO [{svc}] {msg}")

for i in range(100):
    svc = random.choice(services)
    msg = random.choice(warn_messages[svc])
    t = base_time + timedelta(seconds=850 + i)
    lines.append(f"{t.strftime('%Y-%m-%d %H:%M:%S')} WARN [{svc}] {msg}")

# 45 ERROR от payment-service с топ-ошибкой
for i in range(45):
    t = base_time + timedelta(seconds=950 + i)
    lines.append(f"{t.strftime('%Y-%m-%d %H:%M:%S')} ERROR [payment-service] {top_error}")

# 5 misc ERROR от других сервисов
for i in range(5):
    svc = random.choice([s for s in services if s != "payment-service"])
    msg = random.choice(misc_errors)
    t = base_time + timedelta(seconds=1000 + i)
    lines.append(f"{t.strftime('%Y-%m-%d %H:%M:%S')} ERROR [{svc}] {msg}")

random.shuffle(lines)

with open("/var/log/app.log", "w") as f:
    f.write("\n".join(lines) + "\n")
PYEOF

cat > /home/sandbox/TASK.txt <<'TASKEOF'
Инцидент: рост ERROR в логе приложения

Симптом: алерт от мониторинга — за последний час резко выросло число
ERROR в /var/log/app.log. Приложение возвращает 500-е клиентам.

Структура строки лога:
  YYYY-MM-DD HH:MM:SS LEVEL [service-name] message

Шаги расследования:
1. Посмотри файл: head -20 /var/log/app.log
2. Посчитай общее число ERROR: grep -c "ERROR" /var/log/app.log
3. Определи, какой сервис даёт больше всего ошибок:
   grep "ERROR" /var/log/app.log | awk '{print $4}' | sort | uniq -c | sort -rn | head -5
4. Найди топ-ошибку этого сервиса:
   grep "ERROR \[<service>\]" /var/log/app.log | awk -F'] ' '{print $2}' | sort | uniq -c | sort -rn | head -3
5. Напиши отчёт /home/sandbox/report.txt:
   - Строка 1: имя виновного сервиса (например, payment-service)
   - Строка 2: сколько ERROR у этого сервиса (число)
   - Строка 3: текст топ-ошибки (например, "Connection refused to db-payments:5432")
TASKEOF

echo "🚨 Инцидент активирован"

echo "✅ Лабораторная среда готова к работе."