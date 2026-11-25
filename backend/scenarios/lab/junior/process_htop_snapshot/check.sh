#!/bin/bash
# ============================================
# Проверка сценария: Выведи список процессов с помощью команды top в пакетном режиме и сохрани первые 10 строк в файл /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Выведи список процессов с помощью команды top в пакетном режиме и сохрани первые 10 строк в файл /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ]; then
  if grep -q "load average" /home/sandbox/output.txt && [ -s /home/sandbox/output.txt ]; then
    echo "Снимок процессов сохранён"
    exit 0
  fi
fi
echo "Файл со снимком процессов отсутствует или некорректен"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC