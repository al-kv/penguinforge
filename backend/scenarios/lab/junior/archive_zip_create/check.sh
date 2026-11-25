#!/bin/bash
# ============================================
# Проверка сценария: Создай zip-архив файла testfile.txt с именем archive.tar.gz.zip. Архив должен содержать файл testfile.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай zip-архив файла testfile.txt с именем archive.tar.gz.zip. Архив должен содержать файл testfile.txt."
if [ -f /home/sandbox/archive.tar.gz.zip ]; then
  if python3 -m zipfile -l /home/sandbox/archive.tar.gz.zip | grep -q "testfile.txt"; then
    echo "Zip-архив создан и содержит файл"
    exit 0
  fi
fi
echo "Zip-архив не создан или не содержит файл"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC