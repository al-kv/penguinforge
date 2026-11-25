#!/bin/bash
# ============================================
# Проверка сценария: Найди пакет, содержащий "nginx*", с помощью apt-cache search и сохрани первые 100 строк результата в файл /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Найди пакет, содержащий "nginx*", с помощью apt-cache search и сохрани первые 100 строк результата в файл /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ]; then
  expected="$(apt-cache search nginx* | head -n 100)"
  if [ "$(cat /home/sandbox/output.txt)" = "$expected" ]; then
    echo "Поиск пакетов выполнен"
    exit 0
  fi
fi
echo "Файл с результатом поиска отсутствует или неверен"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC