#!/bin/bash
# ============================================
# Проверка сценария: Выведи список установленных пакетов с помощью dpkg -l и сохрани первые 100 строк в файл /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Выведи список установленных пакетов с помощью dpkg -l и сохрани первые 100 строк в файл /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ]; then
  expected="$(dpkg -l | head -n 100)"
  if [ "$(cat /home/sandbox/output.txt)" = "$expected" ]; then
    echo "Список пакетов получен"
    exit 0
  fi
fi
echo "Файл со списком пакетов отсутствует или неверен"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC