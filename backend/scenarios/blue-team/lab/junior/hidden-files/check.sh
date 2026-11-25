#!/bin/bash
EXPECTED_FILE="/home/sandbox/.lab_expected"
ANSWER_FILE="/home/sandbox/hidden_dir.txt"

if [ ! -f "$EXPECTED_FILE" ]; then echo "Ошибка окружения."; exit 1; fi
EXPECTED_DIR=$(cat "$EXPECTED_FILE")
USER_DIR=$(tr -d '[:space:]' < "$ANSWER_FILE" 2>/dev/null)

if [ "$USER_DIR" != "$EXPECTED_DIR" ]; then
    echo "Неверный путь."
    exit 1
fi

if [ -d "$EXPECTED_DIR" ] && [ -f "$EXPECTED_DIR/.stolen_info" ]; then
    exit 0
else
    echo "Папка не содержит признаков вредоносной активности."
    exit 1
fi
