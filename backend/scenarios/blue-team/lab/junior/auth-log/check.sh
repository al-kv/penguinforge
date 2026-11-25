#!/bin/bash
EXPECTED_FILE="/home/sandbox/.lab_expected"
ANSWER_FILE="/home/sandbox/intruder_user.txt"

if [ ! -f "$EXPECTED_FILE" ]; then echo "Ошибка окружения."; exit 1; fi
EXPECTED_USER=$(cat "$EXPECTED_FILE")
USER_ANSWER=$(tr -d '[:space:]' < "$ANSWER_FILE" 2>/dev/null)

if [ "$USER_ANSWER" != "$EXPECTED_USER" ]; then
    echo "Неверное имя пользователя."
    exit 1
fi

if grep -qF "Accepted password for $EXPECTED_USER from 192.168.100.50" /var/log/auth.log; then
    exit 0
else
    echo "Запись о входе не найдена."
    exit 1
fi
