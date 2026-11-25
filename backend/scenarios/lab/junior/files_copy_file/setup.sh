#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: files_copy_file"
rm -f /home/sandbox/source.txt /home/sandbox/destfile
echo "Hello" > /home/sandbox/source.txt

echo "✅ Лабораторная среда готова к работе."