#!/bin/bash
# ============================================
# Проверка сценария: В /etc/network/interfaces указан неверный шлюз 10.255.255.254 — сервер не может выйти в интернет. Исправь gateway на 10.42.0.1
# Параметры: 
# ============================================

echo "🔍 Проверка: В /etc/network/interfaces указан неверный шлюз 10.255.255.254 — сервер не может выйти в интернет. Исправь gateway на 10.42.0.1"
if ! grep -q "gateway 10.42.0.1" /etc/network/interfaces; then
  echo "FAIL: в конфиге нет шлюза 10.42.0.1"
  echo "      строка с gateway: $(grep gateway /etc/network/interfaces)"
  exit 1
fi
if grep -q "gateway 10.255.255.254" /etc/network/interfaces; then
  echo "FAIL: всё ещё указан неверный шлюз"
  exit 1
fi
echo "OK: шлюз 10.42.0.1"
exit 0

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC