#!/bin/bash
# ============================================
# Проверка сценария: 🚨 Инцидент: сервис myapp.service не стартует с ошибкой 'Permission denied'. Три файла в /opt/myapp/ имеют неверные права или владельца. Разберись через ls -la и stat, исправь так, чтобы сервис смог запуститься, и напиши отчёт в /home/sandbox/report.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: 🚨 Инцидент: сервис myapp.service не стартует с ошибкой 'Permission denied'. Три файла в /opt/myapp/ имеют неверные права или владельца. Разберись через ls -la и stat, исправь так, чтобы сервис смог запуститься, и напиши отчёт в /home/sandbox/report.txt."
ERRORS=0

if [ ! -d /opt/myapp ]; then
  echo "FAIL: /opt/myapp не существует"
  exit 1
fi

# 1. start.sh — права 755
if [ -f /opt/myapp/start.sh ]; then
  MODE=$(stat -c %a /opt/myapp/start.sh)
  if [ "$MODE" != "755" ]; then
    echo "FAIL: start.sh права $MODE, ожидалось 755"
    ERRORS=$((ERRORS + 1))
  fi
  if [ ! -x /opt/myapp/start.sh ]; then
    echo "FAIL: start.sh не исполняемый"
    ERRORS=$((ERRORS + 1))
  fi
else
  echo "FAIL: /opt/myapp/start.sh отсутствует"
  ERRORS=$((ERRORS + 1))
fi

# 2. config.yaml — владелец sandbox:sandbox, права 640
if [ -f /opt/myapp/config.yaml ]; then
  OWNER=$(stat -c %U:%G /opt/myapp/config.yaml)
  if [ "$OWNER" != "sandbox:sandbox" ]; then
    echo "FAIL: config.yaml владелец $OWNER, ожидалось sandbox:sandbox"
    ERRORS=$((ERRORS + 1))
  fi
  MODE=$(stat -c %a /opt/myapp/config.yaml)
  if [ "$MODE" != "640" ]; then
    echo "FAIL: config.yaml права $MODE, ожидалось 640"
    ERRORS=$((ERRORS + 1))
  fi
else
  echo "FAIL: /opt/myapp/config.yaml отсутствует"
  ERRORS=$((ERRORS + 1))
fi

# 3. secret.key — права 600
if [ -f /opt/myapp/secret.key ]; then
  MODE=$(stat -c %a /opt/myapp/secret.key)
  if [ "$MODE" != "600" ]; then
    echo "FAIL: secret.key права $MODE, ожидалось 600"
    ERRORS=$((ERRORS + 1))
  fi
else
  echo "FAIL: /opt/myapp/secret.key отсутствует"
  ERRORS=$((ERRORS + 1))
fi

# 4. Функциональная проверка: скрипт работает от sandbox
if [ -x /opt/myapp/start.sh ]; then
  OUTPUT=$(sudo -u sandbox /opt/myapp/start.sh 2>&1 || echo "FAILED")
  if ! echo "$OUTPUT" | grep -q "myapp ready"; then
    echo "FAIL: start.sh не выполняется от sandbox корректно"
    echo "Output: $OUTPUT"
    ERRORS=$((ERRORS + 1))
  fi
fi

# 5. Отчёт
if [ ! -f /home/sandbox/report.txt ]; then
  echo "FAIL: отчёт /home/sandbox/report.txt не создан"
  ERRORS=$((ERRORS + 1))
else
  LINES=$(grep -c . /home/sandbox/report.txt 2>/dev/null || echo 0)
  if [ "$LINES" -lt 3 ]; then
    echo "FAIL: в отчёте меньше 3 строк"
    ERRORS=$((ERRORS + 1))
  fi
  if ! grep -q "start.sh" /home/sandbox/report.txt; then
    echo "FAIL: отчёт не упоминает start.sh (проблема с +x)"
    ERRORS=$((ERRORS + 1))
  fi
  if ! grep -q "config.yaml" /home/sandbox/report.txt; then
    echo "FAIL: отчёт не упоминает config.yaml (проблема с владельцем)"
    ERRORS=$((ERRORS + 1))
  fi
  if ! grep -q "secret.key" /home/sandbox/report.txt; then
    echo "FAIL: отчёт не упоминает secret.key (проблема с правами)"
    ERRORS=$((ERRORS + 1))
  fi
fi

if [ "$ERRORS" -eq 0 ]; then
  echo "OK: все три файла исправлены, скрипт работает от sandbox, отчёт корректен"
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