#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: users_groupadd_create"
sudo groupdel mygroup 2>/dev/null || true

echo "✅ Лабораторная среда готова к работе."