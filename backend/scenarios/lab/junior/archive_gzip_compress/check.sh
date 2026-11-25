#!/bin/bash
# ============================================
# Проверка сценария: Сожми файл testfile.txt при помощи gzip. Исходный файл должен быть удалён, а создан файл testfile.txt.gz.
# Параметры: 
# ============================================

echo "🔍 Проверка: Сожми файл testfile.txt при помощи gzip. Исходный файл должен быть удалён, а создан файл testfile.txt.gz."
if [ -f /home/sandbox/testfile.txt.gz ] && ! [ -f /home/sandbox/testfile.txt ]; then
  if gzip -t /home/sandbox/testfile.txt.gz 2>/dev/null && [ "$(gunzip -c /home/sandbox/testfile.txt.gz 2>/dev/null)" = 'Hello' ]; then
    echo 'Файл корректно сжат и содержит нужные данные'
    exit 0
  fi
fi
echo 'Файл не сжат, повреждён или исходный файл не удалён'
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC