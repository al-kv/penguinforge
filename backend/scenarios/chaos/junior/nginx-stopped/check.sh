#!/bin/bash
# ============================================
# Проверка сценария: Служба nginx остановлена
# Параметры: 
# ============================================

echo "🔍 Проверка: Служба nginx остановлена"
if service nginx status >/dev/null 2>&1; then
  echo "nginx работает"
  exit 0
else
  echo "nginx остановлен"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC