#!/bin/bash
FAKE_NAMES=("apache2" "mysqld" "nginx" "sshd" "systemd-resolved")
PICKED_NAME=${FAKE_NAMES[$RANDOM % ${#FAKE_NAMES[@]}]}
RANDOM_PORT=$((RANDOM % 10000 + 4000))

# Запускаем процесс с подменой имени (argv[0]) через exec -a,
# чтобы имя было видно в ps aux. Одновременно подменяем comm для ss.
(
    exec -a "$PICKED_NAME" socat TCP-LISTEN:$RANDOM_PORT,fork,reuseaddr EXEC:"/bin/sleep 10000",pty,stderr
) &
SOCAT_PID=$!
echo -n "$PICKED_NAME" > /proc/$SOCAT_PID/comm

# Дампы состояния системы для последующей проверки
ss -tlnp > /root/ss_dump.txt
ps -eo pid,comm,args > /root/ps_dump.txt
chmod 600 /root/ss_dump.txt /root/ps_dump.txt

# Ожидаемое значение
mkdir -p /home/sandbox
echo "NAME:$PICKED_NAME PORT:$RANDOM_PORT" > /home/sandbox/.lab_expected
chown root:root /home/sandbox/.lab_expected
chmod 600 /home/sandbox/.lab_expected
