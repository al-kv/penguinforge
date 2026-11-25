#!/bin/bash
# ============================================
# Проверка сценария: Создай скрипт test_script.sh, который с помощью цикла for выводит каждый элемент списка item1_value, item2_value, item3_value на отдельной строке.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай скрипт test_script.sh, который с помощью цикла for выводит каждый элемент списка item1_value, item2_value, item3_value на отдельной строке."
if [ -f /home/sandbox/test_script.sh ] && [ -x /home/sandbox/test_script.sh ]; then
  expected=$(printf "%s\n" "item1_value" "item2_value" "item3_value")
  output=$(/home/sandbox/test_script.sh)
  if [ "$output" = "$expected" ]; then
    echo "Цикл for работает корректно"
    exit 0
  fi
fi
echo "Скрипт с циклом for не работает"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC