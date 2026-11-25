#!/bin/bash
# ============================================
# Проверка сценария: Создай файл testfile.txt с помощью редактора nano, содержащий строку "Hello".
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай файл testfile.txt с помощью редактора nano, содержащий строку "Hello"."
if [ -f /home/sandbox/testfile.txt ]; then
  if grep -q "Hello" /home/sandbox/testfile.txt; then
    echo "Файл создан с нужным содержимым"
    exit 0
  fi
fi
echo "Файл не создан или содержимое неверно"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC