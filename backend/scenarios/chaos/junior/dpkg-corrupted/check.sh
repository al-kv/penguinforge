#!/bin/bash
# ============================================
# Проверка сценария: Повреждена база данных dpkg (файл status переименован)
# Параметры: 
# ============================================

echo "🔍 Проверка: Повреждена база данных dpkg (файл status переименован)"
if [ -f /home/sandbox/status.txt ] && grep -q '^Package:' /home/sandbox/status.txt; then
  echo 'Файл status.txt восстановлен и содержит данные dpkg'
  exit 0
else
  echo 'Файл status.txt отсутствует или пуст'
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC