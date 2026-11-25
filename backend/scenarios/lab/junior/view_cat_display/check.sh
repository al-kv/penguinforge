#!/bin/bash
# ============================================
# Проверка сценария: Создай файл source.txt с содержимым "Hello" и выведи его на экран с помощью cat, сохранив вывод в /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай файл source.txt с содержимым "Hello" и выведи его на экран с помощью cat, сохранив вывод в /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ]; then
  if [ "$(cat /home/sandbox/output.txt)" = "Hello" ]; then
    echo "Вывод cat сохранён"
    exit 0
  fi
fi
echo "Файл cat отсутствует или содержимое неверно"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC