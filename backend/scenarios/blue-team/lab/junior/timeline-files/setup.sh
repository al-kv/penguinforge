#!/bin/bash
HIDDEN_NAME=".hidden_cfg_$(openssl rand -hex 4)"
HIDDEN_PATH="/etc/$HIDDEN_NAME"

# Создаём легитимные недавние файлы (шум)
touch /etc/legit_config_1.conf
touch /etc/legit_config_2.conf
mkdir -p /etc/.hidden_legit_dir
touch /etc/.hidden_legit_file

# Вредоносный скрытый файл с владельцем nobody
touch "$HIDDEN_PATH"
chown nobody:nogroup "$HIDDEN_PATH"
chmod 644 "$HIDDEN_PATH"

mkdir -p /home/sandbox
echo "$HIDDEN_PATH" > /home/sandbox/.lab_expected
chown root:root /home/sandbox/.lab_expected
chmod 600 /home/sandbox/.lab_expected
