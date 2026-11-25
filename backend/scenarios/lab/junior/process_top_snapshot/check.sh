#!/bin/bash
# ============================================
# Проверка сценария: Выведи первые 10 строк вывода команды top в пакетном режиме и сохрани их в /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Выведи первые 10 строк вывода команды top в пакетном режиме и сохрани их в /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ]; then
  if grep -q "load average" /home/sandbox/output.txt && [ -s /home/sandbox/output.txt ]; then
    echo "Снимок top сохранён"
    exit 0
  fi
fi
echo "Файл с выводом top отсутствует или некорректен"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC