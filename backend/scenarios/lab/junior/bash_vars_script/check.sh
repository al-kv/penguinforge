#!/bin/bash
# ============================================
# Проверка сценария: Создай скрипт test_script.sh, который определяет переменные var1="value1" и var2="value2", а затем выводит строку "value1 value2".
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай скрипт test_script.sh, который определяет переменные var1="value1" и var2="value2", а затем выводит строку "value1 value2"."
if [ -f /home/sandbox/test_script.sh ] && [ -x /home/sandbox/test_script.sh ]; then
  expected="value1 value2"
  output=$(/home/sandbox/test_script.sh)
  if [ "$output" = "$expected" ]; then
    echo "Переменные работают корректно"
    exit 0
  fi
fi
echo "Скрипт с переменными не работает"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC