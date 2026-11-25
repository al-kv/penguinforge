# Инцидент

Сервер перегружен, вентиляторы работают на пределе. Обнаружен процесс xmrig, потребляющий 100% CPU. Злоумышленник настроил автозапуск через crontab пользователя `sandbox`.

Ваши действия (от имени sandbox с sudo):
1. Найдите и остановите процесс майнера.
2. Удалите вредоносное задание из crontab пользователя sandbox.
3. Создайте файл /home/sandbox/miner_removed.txt со словом RESOLVED.
Подсказка: используйте pkill, crontab -u sandbox -e.
break.sh
#!/bin/bash
# Создаём скрипт-заглушку майнера
mkdir -p /tmp/.miner
cat > /tmp/.miner/xmrig << 'EOF'
#!/bin/bash
while true; do : ; done
EOF
chmod +x /tmp/.miner/xmrig
# Добавляем задание в crontab sandbox
(crontab -u sandbox -l 2>/dev/null; echo "* * * * * /tmp/.miner/xmrig") | crontab -u sandbox -
# Запускаем процесс от sandbox
sudo -u sandbox nohup /tmp/.miner/xmrig &>/dev/null &
disown
check.sh
#!/bin/bash
FLAG_FILE="/home/sandbox/miner_removed.txt"

# Проверка флага
if [ ! -f "$FLAG_FILE" ] || [ "$(cat $FLAG_FILE)" != "RESOLVED" ]; then
    echo "Флаг не установлен или неверен."
    exit 1
fi

# Процесс не должен существовать
if pgrep -f xmrig > /dev/null; then
    echo "Процесс xmrig всё ещё активен."
    exit 1
fi

# В crontab sandbox не должно быть упоминания xmrig
if crontab -u sandbox -l 2>/dev/null | grep -q 'xmrig'; then
    echo "Запись о майнере присутствует в crontab."
    exit 1
fi

exit 0