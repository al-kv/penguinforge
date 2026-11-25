#!/bin/bash
# ============================================
# Проверка сценария: Удалён публичный SSH-ключ из authorized_keys
# Параметры: 
# ============================================

echo "🔍 Проверка: Удалён публичный SSH-ключ из authorized_keys"
if grep -q "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQ" /home/sandbox/.ssh/authorized_keys; then
  echo "Ключ найден в /home/sandbox/.ssh/authorized_keys"
  exit 0
else
  echo "Ключ отсутствует в /home/sandbox/.ssh/authorized_keys"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC