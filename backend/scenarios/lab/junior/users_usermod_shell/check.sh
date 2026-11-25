#!/bin/bash
# ============================================
# Проверка сценария: Измени оболочку пользователя sandbox на /bin/bash с помощью usermod.
# Параметры: 
# ============================================

echo "🔍 Проверка: Измени оболочку пользователя sandbox на /bin/bash с помощью usermod."
if [ "$(getent passwd sandbox | cut -d: -f7)" = "/bin/bash" ]; then
  echo "Оболочка изменена"
  exit 0
else
  echo "Оболочка не изменена"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC