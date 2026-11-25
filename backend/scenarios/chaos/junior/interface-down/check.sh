#!/bin/bash
# ============================================
# Проверка сценария: Сетевой интерфейс eth0 исключён из автозапуска — в /etc/network/interfaces нет блока auto eth0. Восстанови настройку: auto eth0 + iface eth0 inet dhcp
# Параметры: 
# ============================================

echo "🔍 Проверка: Сетевой интерфейс eth0 исключён из автозапуска — в /etc/network/interfaces нет блока auto eth0. Восстанови настройку: auto eth0 + iface eth0 inet dhcp"
if ! grep -q "^auto eth0" /etc/network/interfaces; then
  echo "FAIL: eth0 не в auto — интерфейс не поднимется автоматически"
  exit 1
fi
if ! grep -q "iface eth0 inet" /etc/network/interfaces; then
  echo "FAIL: нет блока iface eth0"
  exit 1
fi
echo "OK: eth0 автоматически поднимается при загрузке"
exit 0

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC