#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: process_kill_pid"
rm -f /home/sandbox/app.pid /home/sandbox/result.txt
pkill -f "sleep 100" 2>/dev/null || true

echo "✅ Лабораторная среда готова к работе."