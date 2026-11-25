#!/bin/bash
FAKE_NAMES=("sshd" "cron" "dbus-daemon" "systemd-logind")
PICKED_NAME=${FAKE_NAMES[$RANDOM % ${#FAKE_NAMES[@]}]}
RANDOM_PORT=$((RANDOM % 5000 + 4000))

# Создаём легитимные слушающие порты (шум)
nc -l 22 &>/dev/null &   # имитация sshd
nc -l 80 &>/dev/null &   # имитация http
sleep 10000 &

# Запускаем процесс-обманку, который реально слушает порт
socat TCP-LISTEN:$RANDOM_PORT,fork EXEC:"/bin/sleep 10000",pty,stderr &
SOCAT_PID=$!
echo -n "$PICKED_NAME" > /proc/$SOCAT_PID/comm

# Сохраняем дамп ss для проверки
ss -tlnp > /root/ss_dump.txt
chmod 600 /root/ss_dump.txt

mkdir -p /home/sandbox
echo "PROCESS:$PICKED_NAME PORT:$RANDOM_PORT" > /home/sandbox/.lab_expected
chown root:root /home/sandbox/.lab_expected
chmod 600 /home/sandbox/.lab_expected
