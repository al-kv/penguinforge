#!/bin/bash
# ============================================
# Проверка сценария: Создай исполняемый скрипт test_script.sh, который выводит строку "Hello, word!".
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай исполняемый скрипт test_script.sh, который выводит строку "Hello, word!"."
if [ -f /home/sandbox/test_script.sh ] && [ -x /home/sandbox/test_script.sh ]; then
  output=$(/home/sandbox/test_script.sh)
  if [ "$output" = "Hello, word!" ]; then
    echo "Скрипт работает корректно"
    exit 0
  fi
fi
echo "Скрипт не существует, не исполняемый или выводит неверную строку"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC