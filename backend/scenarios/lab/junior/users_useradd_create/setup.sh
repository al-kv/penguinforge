#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: users_useradd_create"
sudo userdel -r sandbox_user 2>/dev/null || true

echo "✅ Лабораторная среда готова к работе."