#!/bin/bash
# ============================================
# Проверка сценария: Получи публичный ключ SSH-сервера localhost с помощью ssh-keyscan и сохрани его в файл /home/sandbox/output.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Получи публичный ключ SSH-сервера localhost с помощью ssh-keyscan и сохрани его в файл /home/sandbox/output.txt."
if [ -f /home/sandbox/output.txt ]; then
  if grep -q "ssh-" /home/sandbox/output.txt; then
    echo "Ключ сервера получен"
    exit 0
  fi
fi
echo "Файл с ключом отсутствует или пуст"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC