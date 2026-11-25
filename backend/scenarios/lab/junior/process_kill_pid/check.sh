#!/bin/bash
# ============================================
# Проверка сценария: Запусти процесс sleep 100 в фоновом режиме, запиши его PID в файл /home/sandbox/app.pid, затем убей процесс с помощью kill и сохрани подтверждение завершения в /home/sandbox/result.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Запусти процесс sleep 100 в фоновом режиме, запиши его PID в файл /home/sandbox/app.pid, затем убей процесс с помощью kill и сохрани подтверждение завершения в /home/sandbox/result.txt."
if [ -f /home/sandbox/app.pid ] && [ -f /home/sandbox/result.txt ]; then
  pid=$(cat /home/sandbox/app.pid)
  if ! kill -0 $pid 2>/dev/null; then
    if grep -q "terminated" /home/sandbox/result.txt; then
      echo "Процесс убит и подтверждение записано"
      exit 0
    fi
  fi
fi
echo "Процесс не убит или файлы отсутствуют"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC