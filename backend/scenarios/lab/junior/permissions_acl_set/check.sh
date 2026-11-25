#!/bin/bash
# ============================================
# Проверка сценария: Установи расширенные права доступа на файл testfile.txt с помощью chmod (например, rw для владельца и r для группы). Затем сохрани вывод stat в /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Установи расширенные права доступа на файл testfile.txt с помощью chmod (например, rw для владельца и r для группы). Затем сохрани вывод stat в /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ]; then
  if grep -q "Access: (0640/-rw-r-----)" /home/sandbox/output.txt; then
    echo "Права изменены корректно"
    exit 0
  fi
fi
echo "Права не изменены или вывод не сохранён"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC