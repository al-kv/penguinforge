#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: archive_tar_create"
rm -rf /home/sandbox/mydir /home/sandbox/archive.tar.gz.tar
mkdir -p /home/sandbox/mydir
echo "Hello" > /home/sandbox/mydir/testfile.txt

echo "✅ Лабораторная среда готова к работе."