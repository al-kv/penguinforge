#!/bin/bash
# ============================================
# Проверка сценария: Измени владельца файла testfile.txt на пользователя root и группу root с помощью chown (используй sudo).
# Параметры: 
# ============================================

echo "🔍 Проверка: Измени владельца файла testfile.txt на пользователя root и группу root с помощью chown (используй sudo)."
if [ "$(stat -c %U:%G /home/sandbox/testfile.txt)" = "root:root" ]; then
  echo "Владелец изменён на root"
  exit 0
else
  echo "Владелец не root"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC