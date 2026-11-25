#!/bin/bash
# ============================================
# Проверка сценария: Скопируй файл source.txt в /home/sandbox/destfile. Содержимое должно совпадать.
# Параметры: 
# ============================================

echo "🔍 Проверка: Скопируй файл source.txt в /home/sandbox/destfile. Содержимое должно совпадать."
if [ -f /home/sandbox/destfile ]; then
  if cmp -s /home/sandbox/source.txt /home/sandbox/destfile; then
    echo "Файл скопирован корректно"
    exit 0
  fi
fi
echo "Копия не создана или содержимое отличается"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC