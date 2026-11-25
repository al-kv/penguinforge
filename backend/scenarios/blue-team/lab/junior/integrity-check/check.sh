#!/bin/bash
EXPECTED_FILE="/home/sandbox/.lab_expected"
ANSWER_FILE="/home/sandbox/modified_file.txt"

if [ ! -f "$EXPECTED_FILE" ]; then
    echo "Ожидаемое значение отсутствует."
    exit 1
fi
EXPECTED_PATH=$(cat "$EXPECTED_FILE")

if [ ! -f "$ANSWER_FILE" ]; then
    echo "Файл $ANSWER_FILE не найден."
    exit 1
fi
USER_PATH=$(tr -d '[:space:]' < "$ANSWER_FILE")

if [ "$USER_PATH" == "$EXPECTED_PATH" ]; then
    # Дополнительно проверяем, что debsums действительно обнаруживает изменение
    if debsums -c 2>&1 | grep -q "$(basename $EXPECTED_PATH)"; then
        exit 0
    else
        echo "debsums не подтверждает изменение файла."
        exit 1
    fi
else
    echo "Указан неверный файл."
    exit 1
fi
