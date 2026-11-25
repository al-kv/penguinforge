#!/bin/bash
# ============================================
# Проверка сценария: 🚨 Дежурный алерт: сервер web-prod1 — диск заполнен. Приложение перестало писать логи. Расследуй: найди виновников, освободи место, напиши отчёт в /home/sandbox/report.txt с тремя самыми большими файлами (по одному в строке).
# Параметры: 
# ============================================

echo "🔍 Проверка: 🚨 Дежурный алерт: сервер web-prod1 — диск заполнен. Приложение перестало писать логи. Расследуй: найди виновников, освободи место, напиши отчёт в /home/sandbox/report.txt с тремя самыми большими файлами (по одному в строке)."
ERRORS=0

if [ -f /tmp/junk.bin ]; then
  echo "FAIL: /tmp/junk.bin всё ещё существует (это мусор)"
  ERRORS=$((ERRORS + 1))
fi

if [ -f /var/log/app.log ]; then
  SIZE=$(stat -c %s /var/log/app.log 2>/dev/null || echo 0)
  if [ "$SIZE" -gt 102400 ]; then
    echo "FAIL: /var/log/app.log всё ещё большой (${SIZE} байт)"
    ERRORS=$((ERRORS + 1))
  fi
fi

if ls /var/log/old_*.log.gz >/dev/null 2>&1; then
  echo "FAIL: старые архивы old_*.log.gz не удалены"
  ERRORS=$((ERRORS + 1))
fi

if [ ! -f /home/sandbox/report.txt ]; then
  echo "FAIL: отчёт /home/sandbox/report.txt не создан"
  ERRORS=$((ERRORS + 1))
else
  LINES=$(grep -c . /home/sandbox/report.txt 2>/dev/null || echo 0)
  if [ "$LINES" -lt 3 ]; then
    echo "FAIL: в отчёте меньше 3 строк (найдено $LINES)"
    ERRORS=$((ERRORS + 1))
  fi
  if ! grep -qE 'junk\.bin|app\.log|old_' /home/sandbox/report.txt; then
    echo "FAIL: отчёт не упоминает найденные файлы"
    ERRORS=$((ERRORS + 1))
  fi
fi

if [ "$ERRORS" -eq 0 ]; then
  echo "OK: диск освобождён, отчёт корректен"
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