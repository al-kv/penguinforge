#!/bin/bash
HIDDEN_DIR="/var/tmp/.hidden_$(openssl rand -hex 4)"
mkdir -p "$HIDDEN_DIR"
touch "$HIDDEN_DIR/.stolen_info"

# Шум: несколько обычных скрытых папок и файлов
mkdir -p /var/tmp/.cache
mkdir -p /var/tmp/.tmp
touch /var/tmp/.trash

mkdir -p /home/sandbox
echo "$HIDDEN_DIR" > /home/sandbox/.lab_expected
chown root:root /home/sandbox/.lab_expected
chmod 600 /home/sandbox/.lab_expected
