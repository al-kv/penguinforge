#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: missing-key"
sudo mkdir -p $(dirname /home/sandbox/.ssh/authorized_keys)
sudo touch /home/sandbox/.ssh/authorized_keys
sudo sed -i '/ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQ/d' /home/sandbox/.ssh/authorized_keys


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."