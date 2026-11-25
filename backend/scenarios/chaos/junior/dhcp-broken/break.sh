#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: dhcp-broken"
sudo mkdir -p /etc/network
sudo tee /etc/network/interfaces > /dev/null <<EOF
auto lo
iface lo inet loopback

auto eth0
iface eth0 inet dhcp
EOF


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."