#!/bin/bash
# ============================================
# Проверка сценария: Создай скрипт test_script.sh, который определяет массив из трёх элементов item1_value, item2_value, item3_value и выводит каждый элемент на отдельной строке.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай скрипт test_script.sh, который определяет массив из трёх элементов item1_value, item2_value, item3_value и выводит каждый элемент на отдельной строке."
if [ -f /home/sandbox/test_script.sh ] && [ -x /home/sandbox/test_script.sh ]; then
  expected=$(printf "%s\n" "item1_value" "item2_value" "item3_value")
  output=$(/home/sandbox/test_script.sh)
  if [ "$output" = "$expected" ]; then
    echo "Скрипт корректно работает с массивом"
    exit 0
  fi
fi
echo "Скрипт не выводит элементы массива построчно"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC