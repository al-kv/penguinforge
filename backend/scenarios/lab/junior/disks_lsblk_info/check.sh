#!/bin/bash
# ============================================
# Проверка сценария: Выведи список блочных устройств с помощью lsblk и сохрани результат в файл /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Выведи список блочных устройств с помощью lsblk и сохрани результат в файл /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ]; then
  if grep -q "NAME" /home/sandbox/output.txt; then
    echo "Информация lsblk сохранена"
    exit 0
  fi
fi
echo "Файл lsblk отсутствует или некорректен"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC