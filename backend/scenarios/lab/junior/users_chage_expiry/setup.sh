#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: users_chage_expiry"
sudo chage -E -1 sandbox
echo "✅ Лабораторная среда готова к работе."