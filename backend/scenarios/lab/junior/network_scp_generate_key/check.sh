#!/bin/bash
# ============================================
# Проверка сценария: Сгенерируй SSH-ключ (тип ed25519) без пароля и сохрани приватный ключ в /home/sandbox/private_key и публичный в /home/sandbox/public_key.
# Параметры: 
# ============================================

echo "🔍 Проверка: Сгенерируй SSH-ключ (тип ed25519) без пароля и сохрани приватный ключ в /home/sandbox/private_key и публичный в /home/sandbox/public_key."
if [ -f /home/sandbox/private_key ] && [ -f /home/sandbox/public_key ]; then
  if ssh-keygen -y -f /home/sandbox/private_key > /tmp/pub_check && cmp -s /tmp/pub_check /home/sandbox/public_key; then
    echo "SSH-ключи сгенерированы корректно"
    rm -f /tmp/pub_check
    exit 0
  fi
fi
echo "SSH-ключи не найдены или не совпадают"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC