#!/bin/bash
INTRUDER_USER="baduser$(openssl rand -hex 3)"

# Добавляем легитимные записи (шум)
cat >> /var/log/auth.log << EOF
May 12 09:00:00 server sshd[1000]: Accepted publickey for admin from 10.0.0.1 port 22 ssh2
May 12 09:05:00 server sshd[1001]: Failed password for root from 10.0.0.2 port 22 ssh2
May 12 10:15:00 server sshd[1002]: Accepted password for $INTRUDER_USER from 192.168.100.50 port 22 ssh2
May 12 10:20:00 server sshd[1003]: Failed password for invalid user test from 10.0.0.3 port 22 ssh2
EOF

mkdir -p /home/sandbox
echo "$INTRUDER_USER" > /home/sandbox/.lab_expected
chown root:root /home/sandbox/.lab_expected
chmod 600 /home/sandbox/.lab_expected
