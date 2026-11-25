#!/bin/bash
# ============================================
# Проверка сценария: 🚨 Инцидент: разработчики случайно удалили каталог /opt/project/config. Есть tar-архив из ночного бэкапа, но он неполный — в нём отсутствуют 2 файла, а 1 файл повреждён. Восстанови из архива то, что есть, найди отсутствующие файлы, воссоздай их и убедись, что содержимое совпадает. Отчёт в /home/sandbox/report.txt.
# Параметры: 
# ============================================

echo "🔍 Проверка: 🚨 Инцидент: разработчики случайно удалили каталог /opt/project/config. Есть tar-архив из ночного бэкапа, но он неполный — в нём отсутствуют 2 файла, а 1 файл повреждён. Восстанови из архива то, что есть, найди отсутствующие файлы, воссоздай их и убедись, что содержимое совпадает. Отчёт в /home/sandbox/report.txt."
ERRORS=0

if [ ! -d /opt/project/config ]; then
  echo "FAIL: /opt/project/config не восстановлен"
  exit 1
fi

FILE_COUNT=$(ls -1 /opt/project/config/ 2>/dev/null | wc -l)
if [ "$FILE_COUNT" -ne 5 ]; then
  echo "FAIL: в /opt/project/config $FILE_COUNT файлов, ожидалось 5"
  ERRORS=$((ERRORS + 1))
fi

# Проверяем содержимое каждого файла
check_content() {
  local file="$1"
  local expected="$2"
  if [ ! -f "/opt/project/config/$file" ]; then
    echo "FAIL: $file отсутствует"
    return 1
  fi
  if ! grep -qF "$expected" "/opt/project/config/$file"; then
    echo "FAIL: $file не содержит '$expected'"
    return 1
  fi
  return 0
}

check_content "app.conf" "server_name=myapp.local" || ERRORS=$((ERRORS + 1))
check_content "logging.conf" "log_level=info" || ERRORS=$((ERRORS + 1))
check_content "db.conf" "db_host=localhost" || ERRORS=$((ERRORS + 1))
check_content "cache.conf" "cache_size=256" || ERRORS=$((ERRORS + 1))
check_content "features.conf" "feature_x=enabled" || ERRORS=$((ERRORS + 1))

# Повреждённый файл не должен сохраниться
if [ -f /opt/project/config/db.conf ] && grep -q "CORRUPTED_BACKUP_DATA" /opt/project/config/db.conf; then
  echo "FAIL: db.conf всё ещё содержит повреждённые данные"
  ERRORS=$((ERRORS + 1))
fi

if [ ! -f /home/sandbox/report.txt ]; then
  echo "FAIL: отчёт /home/sandbox/report.txt не создан"
  ERRORS=$((ERRORS + 1))
else
  LINES=$(grep -c . /home/sandbox/report.txt 2>/dev/null || echo 0)
  if [ "$LINES" -lt 3 ]; then
    echo "FAIL: в отчёте меньше 3 строк"
    ERRORS=$((ERRORS + 1))
  fi
  if ! grep -qE "cache\.conf|features\.conf" /home/sandbox/report.txt; then
    echo "FAIL: отчёт не упоминает отсутствовавший файл"
    ERRORS=$((ERRORS + 1))
  fi
  if ! grep -q "db\.conf" /home/sandbox/report.txt; then
    echo "FAIL: отчёт не упоминает повреждённый файл (db.conf)"
    ERRORS=$((ERRORS + 1))
  fi
  if ! grep -qE '\b5\b' /home/sandbox/report.txt; then
    echo "FAIL: отчёт не упоминает итоговое число файлов (5)"
    ERRORS=$((ERRORS + 1))
  fi
fi

if [ "$ERRORS" -eq 0 ]; then
  echo "OK: каталог восстановлен, отчёт корректен"
  exit 0
fi
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC