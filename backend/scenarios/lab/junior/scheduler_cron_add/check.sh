#!/bin/bash
# ============================================
# Проверка сценария: Добавь в crontab задание, которое каждую минуту записывает строку "Hello from cron" в файл /home/sandbox/cron.log. Убедись, что задание появилось в crontab -l.
# Параметры: 
# ============================================

echo "🔍 Проверка: Добавь в crontab задание, которое каждую минуту записывает строку "Hello from cron" в файл /home/sandbox/cron.log. Убедись, что задание появилось в crontab -l."
if [ -f /home/sandbox/cron_job.txt ] && grep -q "Hello from cron" /home/sandbox/cron_job.txt; then
  echo "Задание cron создано"
  exit 0
else
  echo "Задание cron не найдено"
  exit 1
fi

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC