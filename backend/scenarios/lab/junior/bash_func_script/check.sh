#!/bin/bash
# ============================================
# Проверка сценария: Создай скрипт test_script.sh, в котором определена функция `greet`, принимающая один аргумент (имя) и выводящая строку "Hello, $1!". Затем вызови эту функцию с аргументом "value".
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай скрипт test_script.sh, в котором определена функция `greet`, принимающая один аргумент (имя) и выводящая строку "Hello, $1!". Затем вызови эту функцию с аргументом "value"."
if [ -f /home/sandbox/test_script.sh ] && [ -x /home/sandbox/test_script.sh ]; then
  output=$(/home/sandbox/test_script.sh)
  expected="Hello, value!"
  if [ "$output" = "$expected" ]; then
    echo "Функция работает корректно"
    exit 0
  fi
fi
echo "Скрипт с функцией не работает"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC