#!/bin/bash
FLAG_FILE="/home/sandbox/ufw_ready.txt"

if [ ! -f "$FLAG_FILE" ] || [ "$(cat $FLAG_FILE)" != "READY" ]; then
    echo "Флаг не установлен."
    exit 1
fi

if ! ufw status | grep -q 'Status: active'; then
    echo "UFW не активен."
    exit 1
fi

if ! ufw status | grep -q '22/tcp.*ALLOW'; then
    echo "Нет разрешающего правила для порта 22/tcp."
    exit 1
fi

if ufw status | grep -q '80/tcp'; then
    echo "Обнаружено правило для порта 80/tcp, хотя его быть не должно."
    exit 1
fi

if ! ufw status verbose | grep -q 'Default: deny (incoming)'; then
    echo "Политика входящего трафика не запрещена по умолчанию."
    exit 1
fi

exit 0
