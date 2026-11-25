#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: tmp-full"
sudo mkdir -p /tmp/target
sudo bash -c "seq 1 1000 | xargs -I{} touch /tmp/target/file{}"


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."