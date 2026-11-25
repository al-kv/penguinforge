#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: bash_readfile_line"
rm -f /home/sandbox/test_script.sh /home/sandbox/source.txt
printf "line1\nline2\nline3\n" > /home/sandbox/source.txt

echo "✅ Лабораторная среда готова к работе."