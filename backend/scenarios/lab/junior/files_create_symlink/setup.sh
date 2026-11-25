#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: files_create_symlink"
rm -f /home/sandbox/target.txt /home/sandbox/link
echo "Hello" > /home/sandbox/target.txt

echo "✅ Лабораторная среда готова к работе."