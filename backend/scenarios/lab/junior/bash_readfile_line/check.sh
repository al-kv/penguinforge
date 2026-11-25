#!/bin/bash
# ============================================
# Проверка сценария: Создай скрипт test_script.sh, который читает файл source.txt построчно и выводит каждую строку с префиксом myprefix.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай скрипт test_script.sh, который читает файл source.txt построчно и выводит каждую строку с префиксом myprefix."
if [ -f /home/sandbox/test_script.sh ] && [ -x /home/sandbox/test_script.sh ]; then
  expected=$(printf "%s\n" "myprefixline1" "myprefixline2" "myprefixline3")
  output=$(/home/sandbox/test_script.sh)
  if [ "$output" = "$expected" ]; then
    echo "Скрипт корректно читает файл"
    exit 0
  fi
fi
echo "Скрипт чтения файла не работает"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC