#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: process_jobs_control"
rm -f /home/sandbox/output.txt
pkill -f "sleep 1m" 2>/dev/null || true

echo "✅ Лабораторная среда готова к работе."