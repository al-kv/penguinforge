#!/bin/bash
# ============================================
# Проверка сценария: У файла сняты все права доступа
# Параметры: 
# ============================================

echo "🔍 Проверка: У файла сняты все права доступа"
mode=$(stat -c %a /home/sandbox/target.txt)
if [ "$mode" = "644" ] && [ -r /home/sandbox/target.txt ]; then
  echo "target.txt имеет корректные права"
  exit 0
else
  echo "target.txt имеет неверные права или недоступен"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC