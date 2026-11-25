#!/bin/bash
# ============================================
# Проверка сценария: Создай пустой файл testfile.txt с помощью команды touch.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай пустой файл testfile.txt с помощью команды touch."
if [ -f /home/sandbox/testfile.txt ] && [ ! -s /home/sandbox/testfile.txt ]; then
  echo "Пустой файл создан"
  exit 0
else
  echo "Файл не создан или не пустой"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC