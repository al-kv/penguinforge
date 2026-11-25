#!/bin/bash
# ============================================
# Проверка сценария: Перемести файл source.txt в каталог /home/sandbox/dest с новым именем newname.
# Параметры: 
# ============================================

echo "🔍 Проверка: Перемести файл source.txt в каталог /home/sandbox/dest с новым именем newname."
if [ -f /home/sandbox/dest/newname ] && ! [ -f /home/sandbox/source.txt ]; then
  if [ "$(cat /home/sandbox/dest/newname)" = "Hello" ]; then
    echo "Файл перемещён корректно"
    exit 0
  fi
fi
echo "Файл не перемещён или содержимое неверно"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC