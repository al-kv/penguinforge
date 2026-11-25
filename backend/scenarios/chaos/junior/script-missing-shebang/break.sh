#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: script-missing-shebang"
sudo bash -c 'echo -e "echo test" > /home/sandbox/script.sh'
sudo chmod +x /home/sandbox/script.sh


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."