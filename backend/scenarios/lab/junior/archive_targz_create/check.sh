#!/bin/bash
# ============================================
# Проверка сценария: Создай сжатый tar.gz-архив каталога mydir. Архив должен называться archive.tar.gz.tar.gz и содержать файл mydir/testfile.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай сжатый tar.gz-архив каталога mydir. Архив должен называться archive.tar.gz.tar.gz и содержать файл mydir/testfile.txt."
if [ -f /home/sandbox/archive.tar.gz.tar.gz ]; then
  if tar -tzf /home/sandbox/archive.tar.gz.tar.gz | grep -q "mydir/testfile.txt"; then
    echo "Архив создан и содержит нужный файл"
    exit 0
  fi
fi
echo "Архив не создан или не содержит нужный файл"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC