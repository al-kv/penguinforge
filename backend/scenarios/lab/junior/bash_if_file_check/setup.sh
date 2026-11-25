#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: bash_if_file_check"
rm -f /home/sandbox/test_script.sh /home/sandbox/target.txt
if [ "/home/sandbox/create" = "yes" ]; then
  touch /home/sandbox/target.txt
fi

echo "✅ Лабораторная среда готова к работе."