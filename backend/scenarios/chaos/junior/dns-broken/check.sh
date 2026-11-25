#!/bin/bash
# ============================================
# Проверка сценария: В /etc/resolv.conf указан неверный DNS-сервер
# Параметры: 
# ============================================

echo "🔍 Проверка: В /etc/resolv.conf указан неверный DNS-сервер"
if grep -q '^nameserver 8.8.8.8' /etc/resolv.conf; then
  echo "DNS-сервер 8.8.8.8 прописан"
  exit 0
else
  echo "DNS-сервер 8.8.8.8 не найден в /etc/resolv.conf"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC