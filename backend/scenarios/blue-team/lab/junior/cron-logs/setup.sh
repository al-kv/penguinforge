#!/bin/bash
SCRIPT_NAME=".hidden_$(openssl rand -hex 4).sh"
FULL_PATH="/tmp/$SCRIPT_NAME"

# Добавляем легитимные cron-записи (шум)
for i in {1..10}; do
    echo "May 12 10:15:0${i} server CRON[100${i}]: (root) CMD (run-parts /etc/cron.hourly)" >> /var/log/syslog
done

# Вредоносная запись
cat >> /var/log/syslog << EOF
May 12 10:15:30 server CRON[2000]: (root) CMD (/bin/bash $FULL_PATH)
EOF

touch "$FULL_PATH"
chmod +x "$FULL_PATH"

mkdir -p /home/sandbox
echo "$FULL_PATH" > /home/sandbox/.lab_expected
chown root:root /home/sandbox/.lab_expected
chmod 600 /home/sandbox/.lab_expected
