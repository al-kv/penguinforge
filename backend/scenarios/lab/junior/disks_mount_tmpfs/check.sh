#!/bin/bash
# ============================================
# Проверка сценария: Добавь в /etc/fstab запись для автоматического монтирования tmpfs в /mnt/data (size=20M)
# Параметры: 
# ============================================

echo "🔍 Проверка: Добавь в /etc/fstab запись для автоматического монтирования tmpfs в /mnt/data (size=20M)"
if ! grep -qE "^tmpfs[[:space:]]+/mnt/data[[:space:]]+tmpfs" /etc/fstab; then
  echo "FAIL: /etc/fstab не содержит записи для tmpfs /mnt/data"
  exit 1
fi
if ! grep -q "size=20M" /etc/fstab; then
  echo "FAIL: в опциях не указан size=20M"
  exit 1
fi
echo "OK: fstab содержит tmpfs /mnt/data с size=20M"
exit 0

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC