#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: archive_gzip_compress"
rm -f /home/sandbox/testfile.txt /home/sandbox/testfile.txt.gz
echo "Hello" > /home/sandbox/testfile.txt

echo "✅ Лабораторная среда готова к работе."