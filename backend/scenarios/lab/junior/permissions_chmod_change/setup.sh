#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: permissions_chmod_change"
rm -f /home/sandbox/testfile.txt
echo "content" > /home/sandbox/testfile.txt
chmod 600 /home/sandbox/testfile.txt

echo "✅ Лабораторная среда готова к работе."