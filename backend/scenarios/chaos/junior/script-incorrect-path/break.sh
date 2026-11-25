#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: script-incorrect-path"
sudo bash -c 'echo -e "#!/bin/bash\necho test" > /home/sandbox/script.sh'
sudo chmod +x /home/sandbox/script.sh
sudo mv /home/sandbox/script.sh /tmp/moved-$(basename /home/sandbox/script.sh)


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."