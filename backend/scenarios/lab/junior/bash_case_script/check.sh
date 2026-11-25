#!/bin/bash
# ============================================
# Проверка сценария: Создай скрипт test_script.sh, который принимает один аргумент и с помощью case выводит: для 'start' — Starting, для 'stop' — Stopping, для 'restart' — Restarting, иначе — default.
# Параметры: 
# ============================================

echo "🔍 Проверка: Создай скрипт test_script.sh, который принимает один аргумент и с помощью case выводит: для 'start' — Starting, для 'stop' — Stopping, для 'restart' — Restarting, иначе — default."
if [ -f /home/sandbox/test_script.sh ] && [ -x /home/sandbox/test_script.sh ]; then
  test_start=$(/home/sandbox/test_script.sh start)
  test_stop=$(/home/sandbox/test_script.sh stop)
  test_restart=$(/home/sandbox/test_script.sh restart)
  test_other=$(/home/sandbox/test_script.sh foo)
  if [ "$test_start" = "Starting" ] && [ "$test_stop" = "Stopping" ] && [ "$test_restart" = "Restarting" ] && [ "$test_other" = "default" ]; then
    echo "Скрипт с case работает правильно"
    exit 0
  fi
fi
echo "Скрипт с case не прошёл проверку"
exit 1

RC=$?

if [ $RC -eq 0 ]; then
  echo "✅ Проверка пройдена успешно"
else
  echo "❌ Проверка не пройдена"
fi
exit $RC