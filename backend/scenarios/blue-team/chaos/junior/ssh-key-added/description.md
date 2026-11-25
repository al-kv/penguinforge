# Инцидент

В логах SSH обнаружена подозрительная аутентификация. Проверьте ~/.ssh/authorized_keys пользователя sandbox. Злоумышленник добавил свой ключ (содержит комментарий evil@hacker). Однако в файле также присутствует легитимный ключ администратора admin@company. 

Ваши действия:
1. Удалите **только вредоносную строку, не трогая легитимный ключ.
2. Убедитесь, что неавторизованный ключ удалён, а легитимный остался.
3. Создайте файл /home/sandbox/ssh_secured.txt со словом SECURED.
break.sh
#!/bin/bash
SSH_DIR="/home/sandbox/.ssh"
AUTH_FILE="$SSH_DIR/authorized_keys"
LEGIT_KEY="ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQ... admin@company"
EVIL_KEY="ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQ... evil@hacker"

mkdir -p "$SSH_DIR"
echo "$LEGIT_KEY" > "$AUTH_FILE"
echo "$EVIL_KEY" >> "$AUTH_FILE"
chown -R sandbox:sandbox "$SSH_DIR"
chmod 700 "$SSH_DIR"
chmod 600 "$AUTH_FILE"
check.sh
#!/bin/bash
FLAG_FILE="/home/sandbox/ssh_secured.txt"
AUTH_FILE="/home/sandbox/.ssh/authorized_keys"

if [ ! -f "$FLAG_FILE" ] || [ "$(cat $FLAG_FILE)" != "SECURED" ]; then
    echo "Флаг не установлен или неверен."
    exit 1
fi

if grep -q 'evil@hacker' "$AUTH_FILE" 2>/dev/null; then
    echo "Вредоносный ключ всё ещё присутствует."
    exit 1
fi

if ! grep -q 'admin@company' "$AUTH_FILE" 2>/dev/null; then
    echo "Легитимный ключ был удалён!"
    exit 1
fi

exit 0