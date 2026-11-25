#!/bin/bash
# ============================================
# Проверка сценария: Создай скрипт test_script.sh, который принимает два аргумента и выводит их в обратном порядке через пробел. Пример: при вызове `./test_script.sh first second` должен вывести `second first`.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай скрипт test_script.sh, который принимает два аргумента и выводит их в обратном порядке через пробел. Пример: при вызове `./test_script.sh first second` должен вывести `second first`."
if [ -f /home/sandbox/test_script.sh ] && [ -x /home/sandbox/test_script.sh ]; then
  output=$(/home/sandbox/test_script.sh first second)
  if [ "$output" = "second first" ]; then
    echo "Скрипт корректно обрабатывает аргументы"
    exit 0
  fi
fi
echo "Скрипт не работает с аргументами"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC