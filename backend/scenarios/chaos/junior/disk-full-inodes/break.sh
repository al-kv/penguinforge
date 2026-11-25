#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: disk-full-inodes"
sudo mkdir -p /home/sandbox/target
sudo bash -c "seq 1 10000 | xargs -I{} touch /home/sandbox/target/file{}"


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."