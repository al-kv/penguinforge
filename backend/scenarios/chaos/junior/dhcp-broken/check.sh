#!/bin/bash
# ============================================
# Проверка сценария: Сервер не получает IP по DHCP — в /etc/network/interfaces для eth0 указан dhcp, но сеть без DHCP-сервера. Настрой статический IP 10.0.0.10/24 с шлюзом 10.0.0.1
# Параметры: 
# ============================================

echo "🔍 Проверка: Сервер не получает IP по DHCP — в /etc/network/interfaces для eth0 указан dhcp, но сеть без DHCP-сервера. Настрой статический IP 10.0.0.10/24 с шлюзом 10.0.0.1"
if [ ! -f /etc/network/interfaces ]; then
  echo "FAIL: /etc/network/interfaces отсутствует"
  exit 1
fi

if ! grep -q "iface eth0 inet static" /etc/network/interfaces; then
  echo "FAIL: eth0 всё ещё настроен на dhcp"
  exit 1
fi

if ! grep -q "address 10.0.0.10" /etc/network/interfaces; then
  echo "FAIL: не указан статический адрес 10.0.0.10"
  exit 1
fi

if ! grep -q "gateway 10.0.0.1" /etc/network/interfaces; then
  echo "FAIL: не указан шлюз 10.0.0.1"
  exit 1
fi

echo "OK: eth0 настроен на статический IP 10.0.0.10/24 через 10.0.0.1"
exit 0

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC