#!/bin/bash
# ============================================
# Проверка сценария: Выполни ping для localhost (4 пакета) и сохрани вывод в файл /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Выполни ping для localhost (4 пакета) и сохрани вывод в файл /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ]; then
  if grep -q "PING" /home/sandbox/output.txt && grep -q "statistics" /home/sandbox/output.txt; then
    echo "Ping выполнен и вывод сохранён"
    exit 0
  fi
fi
echo "Файл ping отсутствует или некорректен"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC