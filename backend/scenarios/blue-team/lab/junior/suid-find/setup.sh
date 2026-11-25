#!/bin/bash
SUID_FILE="/var/tmp/.hidden_suid_$(openssl rand -hex 4)"
cp /bin/sleep "$SUID_FILE"
chown root:root "$SUID_FILE"
chmod u+s "$SUID_FILE"

# Шум: создаём обычный файл и легитимный SUID (passwd уже есть, но для реализма добавим)
touch /var/tmp/normal_file
chmod 644 /var/tmp/normal_file

mkdir -p /home/sandbox
echo "$SUID_FILE" > /home/sandbox/.lab_expected
chown root:root /home/sandbox/.lab_expected
chmod 600 /home/sandbox/.lab_expected
