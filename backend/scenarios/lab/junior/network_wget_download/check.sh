#!/bin/bash
# ============================================
# Проверка сценария: Скачай файл по URL "http://localhost" с помощью python3 (модуль urllib) и сохрани его в /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Скачай файл по URL "http://localhost" с помощью python3 (модуль urllib) и сохрани его в /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ] && [ "$(cat /home/sandbox/output.txt)" = 'Hello web' ]; then
  echo 'Файл скачан и содержит ожидаемое содержимое'
  exit 0
else
  echo 'Файл не скачан или содержимое неверное'
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC