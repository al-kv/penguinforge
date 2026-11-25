#!/bin/bash
# ============================================
# Проверка сценария: Удали из /etc/fstab запись авто-монтирования tmpfs для /mnt/data — этот каталог больше не нужен
# Параметры: 
# ============================================

echo "🔍 Проверка: Удали из /etc/fstab запись авто-монтирования tmpfs для /mnt/data — этот каталог больше не нужен"
if grep -qE "^tmpfs[[:space:]]+/mnt/data" /etc/fstab; then
  echo "FAIL: запись для /mnt/data всё ещё в fstab"
  exit 1
fi
echo "OK: /etc/fstab не содержит записи для /mnt/data"
exit 0

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC