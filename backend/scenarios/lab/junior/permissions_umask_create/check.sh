#!/bin/bash
# ============================================
# Проверка сценария: Установи umask 022, затем создай файл testfile.txt и убедись, что его права соответствуют ожидаемым (вычисляются автоматически).
# Параметры: 
# ============================================

echo "🔍 Проверка: Установи umask 022, затем создай файл testfile.txt и убедись, что его права соответствуют ожидаемым (вычисляются автоматически)."
if [ -f /home/sandbox/testfile.txt ]; then
  expected_mode=$(printf '%o' $(( 0666 & ~0022 )))
  actual_mode=$(stat -c %a /home/sandbox/testfile.txt)
  if [ "$actual_mode" = "$expected_mode" ]; then
    echo "Umask применён, права верны"
    exit 0
  fi
fi
echo "Файл не создан или права неверны"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC