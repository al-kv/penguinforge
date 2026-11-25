#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: users_usermod_shell"
sudo usermod -s /bin/bash sandbox

echo "✅ Лабораторная среда готова к работе."