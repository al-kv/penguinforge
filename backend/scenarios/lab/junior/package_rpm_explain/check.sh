#!/bin/bash
# ============================================
# Проверка сценария: Создай файл /home/sandbox/output.txt, в котором объясняется, что в Debian/Ubuntu вместо rpm используется dpkg. В файле должна быть строка "rpm is not used in Debian-based systems; use dpkg instead.".
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай файл /home/sandbox/output.txt, в котором объясняется, что в Debian/Ubuntu вместо rpm используется dpkg. В файле должна быть строка "rpm is not used in Debian-based systems; use dpkg instead."."
if [ -f /home/sandbox/output.txt ]; then
  if grep -q "rpm is not used in Debian-based systems; use dpkg instead." /home/sandbox/output.txt; then
    echo "Объяснение записано"
    exit 0
  fi
fi
echo "Файл с объяснением отсутствует или неверен"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC