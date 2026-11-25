#!/bin/bash
HIDDEN_DIR="/dev/.hidden"
mkdir -p "$HIDDEN_DIR"
RANDOM_NAME=".rk$RANDOM"
echo "rootkit placeholder" > "$HIDDEN_DIR/$RANDOM_NAME"

# Запускаем rkhunter однократно и сохраняем вывод
rkhunter --check --skip-keypress --quiet > /root/rkhunter_output.txt 2>&1
chmod 600 /root/rkhunter_output.txt

mkdir -p /home/sandbox
echo "$HIDDEN_DIR/$RANDOM_NAME" > /home/sandbox/.lab_expected
chown root:root /home/sandbox/.lab_expected
chmod 600 /home/sandbox/.lab_expected
