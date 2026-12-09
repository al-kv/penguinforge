#!/bin/bash
echo "🔍 Проверка: скрипт test_script.sh читает source.txt построчно и выводит строки с префиксом myprefix"

if [ -x /home/sandbox/test_script.sh ]; then
  output=$(cd /home/sandbox && ./test_script.sh 2>/dev/null)
  norm=$(printf '%s' "$output" | tr -d '[:space:]')
  if [ "$norm" = "myprefixline1myprefixline2myprefixline3" ]; then
    echo "Скрипт корректно читает файл"
    exit 0
  fi
fi

echo "Скрипт чтения файла не работает"
exit 1
