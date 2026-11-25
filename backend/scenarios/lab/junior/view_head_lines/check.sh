#!/bin/bash
# ============================================
# Проверка сценария: Создай файл source.txt с 10 строками (line1..line10) и выведи первые 3 строк с помощью head, сохранив их в /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай файл source.txt с 10 строками (line1..line10) и выведи первые 3 строк с помощью head, сохранив их в /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ]; then
  expected="$(head -n 3 /home/sandbox/source.txt)"
  if [ "$(cat /home/sandbox/output.txt)" = "$expected" ]; then
    echo "Вывод head сохранён"
    exit 0
  fi
fi
echo "Файл head отсутствует или содержимое неверно"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC