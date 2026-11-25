#!/bin/bash
# ============================================
# Проверка сценария: Вычисли размер каталога mydir с помощью du и сохрани вывод в файл /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Вычисли размер каталога mydir с помощью du и сохрани вывод в файл /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ]; then
  if grep -q "/home/sandbox/mydir" /home/sandbox/output.txt && grep -Eq "[0-9]+[KM]?" /home/sandbox/output.txt; then
    echo "Отчёт du создан и содержит размер каталога"
    exit 0
  fi
fi
echo "Файл отчёта du отсутствует или некорректен"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC