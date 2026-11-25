#!/bin/bash
# ============================================
# Проверка сценария: Создай скрипт test_script.sh, который с помощью цикла while выводит числа от 1 до 1 в обратном порядке, каждое на отдельной строке.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай скрипт test_script.sh, который с помощью цикла while выводит числа от 1 до 1 в обратном порядке, каждое на отдельной строке."
if [ -f /home/sandbox/test_script.sh ] && [ -x /home/sandbox/test_script.sh ]; then
  expected=$(seq -s ' ' 1 -1 1 | tr ' ' '\n')
  output=$(/home/sandbox/test_script.sh)
  if [ "$output" = "$expected" ]; then
    echo "Цикл while работает корректно"
    exit 0
  fi
fi
echo "Скрипт с циклом while не работает"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC