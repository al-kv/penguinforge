#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: network_wget_download"
rm -f /home/sandbox/output.txt
mkdir -p /tmp/webroot
echo "Hello web" > /tmp/webroot/index.html

echo "✅ Лабораторная среда готова к работе."