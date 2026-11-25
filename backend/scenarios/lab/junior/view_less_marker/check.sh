#!/bin/bash
# ============================================
# Проверка сценария: Используй команду less для просмотра файла source.txt. После просмотра создай файл-маркер /home/sandbox/marker с текстом "viewed".
# Параметры: 
# ============================================

echo "🔍 Проверка: Используй команду less для просмотра файла source.txt. После просмотра создай файл-маркер /home/sandbox/marker с текстом "viewed"."
if [ -f /home/sandbox/marker ]; then
  if grep -q "viewed" /home/sandbox/marker; then
    echo "Файл просмотрен (маркер создан)"
    exit 0
  fi
fi
echo "Маркер не создан"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC