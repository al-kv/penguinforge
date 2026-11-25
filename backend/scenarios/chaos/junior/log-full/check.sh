#!/bin/bash
# ============================================
# Проверка сценария: Файл журнала разросся до огромного размера
# Параметры: 
# ============================================

echo "🔍 Проверка: Файл журнала разросся до огромного размера"
if [ ! -f /home/sandbox/target.log ] || [ $(sudo stat -c %s /home/sandbox/target.log) -lt 1024 ]; then
  echo "Файл /home/sandbox/target.log отсутствует или мал"
  exit 0
else
  echo "Файл /home/sandbox/target.log большой"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC