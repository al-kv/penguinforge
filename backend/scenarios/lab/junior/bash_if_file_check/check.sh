#!/bin/bash
# ============================================
# Проверка сценария: Создай скрипт test_script.sh, который проверяет существование файла target.txt и выводит "exists", если файл существует, иначе "not exists".
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай скрипт test_script.sh, который проверяет существование файла target.txt и выводит "exists", если файл существует, иначе "not exists"."
if [ -f /home/sandbox/test_script.sh ] && [ -x /home/sandbox/test_script.sh ]; then
  output=$(/home/sandbox/test_script.sh)
  if [ "/home/sandbox/create" = "yes" ]; then
    expected="exists"
  else
    expected="not exists"
  fi
  if [ "$output" = "$expected" ]; then
    echo "Скрипт корректно проверяет файл"
    exit 0
  fi
fi
echo "Скрипт не прошёл проверку"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC