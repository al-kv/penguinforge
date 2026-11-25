#!/bin/bash
# ============================================
# Проверка сценария: Создай файл /home/sandbox/output.txt, в котором объясняется, что в Debian/Ubuntu вместо yum используется apt. В файле должна быть строка "yum is not used in Debian-based systems; use apt instead.".
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай файл /home/sandbox/output.txt, в котором объясняется, что в Debian/Ubuntu вместо yum используется apt. В файле должна быть строка "yum is not used in Debian-based systems; use apt instead."."
if [ -f /home/sandbox/output.txt ]; then
  if grep -q "yum is not used in Debian-based systems; use apt instead." /home/sandbox/output.txt; then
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