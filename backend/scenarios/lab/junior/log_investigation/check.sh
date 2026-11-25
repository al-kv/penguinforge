#!/bin/bash
# ============================================
# Проверка сценария: 🚨 Дежурный алерт: в /var/log/app.log резко выросло количество ERROR за последний час. Приложение жалуется на 500-е. Разберись: найди виновный сервис, определи масштаб и топ-ошибку. Напиши отчёт в /home/sandbox/report.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: 🚨 Дежурный алерт: в /var/log/app.log резко выросло количество ERROR за последний час. Приложение жалуется на 500-е. Разберись: найди виновный сервис, определи масштаб и топ-ошибку. Напиши отчёт в /home/sandbox/report.txt."
ERRORS=0

if [ ! -f /home/sandbox/report.txt ]; then
  echo "FAIL: отчёт /home/sandbox/report.txt не создан"
  exit 1
fi

LINES=$(grep -c . /home/sandbox/report.txt 2>/dev/null || echo 0)
if [ "$LINES" -lt 3 ]; then
  echo "FAIL: в отчёте меньше 3 строк (найдено $LINES)"
  ERRORS=$((ERRORS + 1))
fi

if ! grep -q "payment-service" /home/sandbox/report.txt; then
  echo "FAIL: отчёт не указывает виновный сервис (payment-service)"
  ERRORS=$((ERRORS + 1))
fi

if ! grep -qE '\b45\b' /home/sandbox/report.txt; then
  echo "FAIL: отчёт не указывает правильное число ERROR (45)"
  ERRORS=$((ERRORS + 1))
fi

if ! grep -q "Connection refused to db-payments:5432" /home/sandbox/report.txt; then
  echo "FAIL: отчёт не указывает топ-ошибку (Connection refused to db-payments:5432)"
  ERRORS=$((ERRORS + 1))
fi

if [ "$ERRORS" -eq 0 ]; then
  echo "OK: виновный сервис найден, число ERROR и топ-ошибка верны"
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