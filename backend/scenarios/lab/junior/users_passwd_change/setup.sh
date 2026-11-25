#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: users_passwd_change"
echo "sandbox:oldpassword" | sudo chpasswd
rm -f /home/sandbox/result.txt

echo "✅ Лабораторная среда готова к работе."