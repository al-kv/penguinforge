#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: files_move_file"
rm -rf /home/sandbox/dest
rm -f /home/sandbox/source.txt
mkdir -p /home/sandbox/dest
echo "Hello" > /home/sandbox/source.txt

echo "✅ Лабораторная среда готова к работе."