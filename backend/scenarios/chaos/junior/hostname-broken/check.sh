#!/bin/bash
# ============================================
# Проверка сценария: Имя хоста изменено на неверное — приведи его к correcthost через /etc/hostname
# Параметры: 
# ============================================

echo "🔍 Проверка: Имя хоста изменено на неверное — приведи его к correcthost через /etc/hostname"
current=$(cat /etc/hostname)
if [ "$current" = "correcthost" ]; then
  echo "Hostname корректен"
  exit 0
else
  echo "Hostname неверный: $current"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC