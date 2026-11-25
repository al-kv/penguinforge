#!/bin/bash
# ============================================
# Проверка сценария: Измени пароль пользователя sandbox на "newpassword" с помощью команды chpasswd (используй echo и sudo). Запиши подтверждение успеха в файл /home/sandbox/result.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Измени пароль пользователя sandbox на "newpassword" с помощью команды chpasswd (используй echo и sudo). Запиши подтверждение успеха в файл /home/sandbox/result.txt."
if [ -f /home/sandbox/result.txt ] && grep -q "changed" /home/sandbox/result.txt; then
  echo "Пароль изменён"
  exit 0
else
  echo "Пароль не изменён"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC