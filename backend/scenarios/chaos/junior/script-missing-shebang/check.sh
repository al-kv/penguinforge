#!/bin/bash
# ============================================
# Проверка сценария: У скрипта отсутствует shebang
# Параметры: 
# ============================================

echo "🔍 Проверка: У скрипта отсутствует shebang"
first_line=$(sudo head -n 1 /home/sandbox/script.sh)
if [[ "$first_line" == "#!"* ]]; then
  echo "Shebang присутствует"
  exit 0
else
  echo "Shebang отсутствует"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC