#!/bin/bash
# ============================================
# Проверка сценария: Исчерпаны inodes из-за множества мелких файлов
# Параметры: 
# ============================================

echo "🔍 Проверка: Исчерпаны inodes из-за множества мелких файлов"
if [ ! -d /home/sandbox/target ] || [ -z "$(sudo ls -A /home/sandbox/target)" ]; then
  echo "Директория /home/sandbox/target пуста или отсутствует"
  exit 0
else
  echo "В директории /home/sandbox/target остались файлы"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC