#!/bin/bash
# ============================================
# Проверка сценария: 🚨 Инцидент: старая плоская структура конфигов в /opt/legacy/conf/ мешает деплою. Требуется реорганизация: разложить файлы по подкаталогам (app/, db/, cache/, secrets/), переименовать старый формат .ini в новый .conf, а секрет (пароль БД) вынести в отдельный файл /opt/new/conf/secrets/.env с chmod 600. Итоговая структура должна быть идентична /home/sandbox/EXPECTED_STRUCTURE.txt. Отчёт в /home/sandbox/report.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: 🚨 Инцидент: старая плоская структура конфигов в /opt/legacy/conf/ мешает деплою. Требуется реорганизация: разложить файлы по подкаталогам (app/, db/, cache/, secrets/), переименовать старый формат .ini в новый .conf, а секрет (пароль БД) вынести в отдельный файл /opt/new/conf/secrets/.env с chmod 600. Итоговая структура должна быть идентична /home/sandbox/EXPECTED_STRUCTURE.txt. Отчёт в /home/sandbox/report.txt."
ERRORS=0

# 1. Все 5 файлов на месте
for f in \
  /opt/new/conf/app/main.conf \
  /opt/new/conf/app/logging.conf \
  /opt/new/conf/db/main.conf \
  /opt/new/conf/cache/main.conf \
  /opt/new/conf/secrets/.env; do
  if [ ! -f "$f" ]; then
    echo "FAIL: отсутствует $f"
    ERRORS=$((ERRORS + 1))
  fi
done

# 2. Содержимое файлов
if ! grep -q "name=myapp" /opt/new/conf/app/main.conf 2>/dev/null; then
  echo "FAIL: app/main.conf не содержит name=myapp"
  ERRORS=$((ERRORS + 1))
fi

if ! grep -q "level=info" /opt/new/conf/app/logging.conf 2>/dev/null; then
  echo "FAIL: app/logging.conf не содержит level=info"
  ERRORS=$((ERRORS + 1))
fi

if ! grep -q "host=localhost" /opt/new/conf/db/main.conf 2>/dev/null; then
  echo "FAIL: db/main.conf не содержит host=localhost"
  ERRORS=$((ERRORS + 1))
fi

# cache/main.conf должен содержать данные из обоих файлов
if ! grep -q "port=6379" /opt/new/conf/cache/main.conf 2>/dev/null; then
  echo "FAIL: cache/main.conf не содержит port=6379 (из redis.ini)"
  ERRORS=$((ERRORS + 1))
fi

if ! grep -q "size=256" /opt/new/conf/cache/main.conf 2>/dev/null; then
  echo "FAIL: cache/main.conf не содержит size=256 (из cache-size.ini)"
  ERRORS=$((ERRORS + 1))
fi

# 3. Пароль в secrets/.env с корректным содержимым
if ! grep -q "DB_PASSWORD=S3CR3T_P@SS" /opt/new/conf/secrets/.env 2>/dev/null; then
  echo "FAIL: secrets/.env не содержит DB_PASSWORD=S3CR3T_P@SS"
  ERRORS=$((ERRORS + 1))
fi

# 4. Права на .env — 600
ENV_MODE=$(stat -c %a /opt/new/conf/secrets/.env 2>/dev/null)
if [ "$ENV_MODE" != "600" ]; then
  echo "FAIL: права на secrets/.env = $ENV_MODE, ожидалось 600"
  ERRORS=$((ERRORS + 1))
fi

# 5. Пароль не утёк в другие файлы
LEAK_COUNT=$(grep -rl "S3CR3T_P@SS" /opt/new/conf/ 2>/dev/null | grep -v "secrets/.env" | wc -l)
if [ "$LEAK_COUNT" -ne 0 ]; then
  echo "FAIL: пароль найден в $LEAK_COUNT файлах помимо secrets/.env"
  ERRORS=$((ERRORS + 1))
fi

# 6. Итоговое число файлов
TOTAL=$(find /opt/new/conf/ -type f 2>/dev/null | wc -l)
if [ "$TOTAL" -ne 5 ]; then
  echo "FAIL: в /opt/new/conf/ $TOTAL файлов, ожидалось 5"
  ERRORS=$((ERRORS + 1))
fi

# 7. Отчёт
if [ ! -f /home/sandbox/report.txt ]; then
  echo "FAIL: отчёт /home/sandbox/report.txt не создан"
  ERRORS=$((ERRORS + 1))
else
  LINES=$(grep -c . /home/sandbox/report.txt 2>/dev/null || echo 0)
  if [ "$LINES" -lt 3 ]; then
    echo "FAIL: в отчёте меньше 3 строк"
    ERRORS=$((ERRORS + 1))
  fi
  if ! grep -q "/opt/new/conf/secrets/.env" /home/sandbox/report.txt; then
    echo "FAIL: отчёт не упоминает путь .env"
    ERRORS=$((ERRORS + 1))
  fi
  if ! grep -q "database.ini" /home/sandbox/report.txt; then
    echo "FAIL: отчёт не упоминает исходный файл database.ini"
    ERRORS=$((ERRORS + 1))
  fi
  if ! grep -qE '\b5\b' /home/sandbox/report.txt; then
    echo "FAIL: отчёт не упоминает число файлов (5)"
    ERRORS=$((ERRORS + 1))
  fi
fi

if [ "$ERRORS" -eq 0 ]; then
  echo "OK: структура реорганизована, пароль изолирован, отчёт корректен"
  exit 0
fi
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC