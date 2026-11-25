#!/bin/bash
EXPECTED_FILE="/home/sandbox/.lab_expected"
ANSWER_FILE="/home/sandbox/recent_hidden.txt"

if [ ! -f "$EXPECTED_FILE" ]; then echo "Ошибка окружения."; exit 1; fi
EXPECTED_PATH=$(cat "$EXPECTED_FILE")
USER_PATH=$(tr -d '[:space:]' < "$ANSWER_FILE" 2>/dev/null)

if [ "$USER_PATH" != "$EXPECTED_PATH" ]; then
    echo "Неверный путь."
    exit 1
fi

if [ -f "$EXPECTED_PATH" ] && [ "$(stat -c %U "$EXPECTED_PATH")" == "nobody" ]; then
    exit 0
else
    echo "Файл не соответствует условиям."
    exit 1
fi
