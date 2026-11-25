#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: scheduler_at_systemd"
rm -f /home/sandbox/marker
pkill -f "sleep 60" 2>/dev/null || true

echo "✅ Лабораторная среда готова к работе."