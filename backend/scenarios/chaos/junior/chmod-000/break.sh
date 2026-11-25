#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: chmod-000"
touch /home/sandbox/target.txt
sudo chmod 000 /home/sandbox/target.txt


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."