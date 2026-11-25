#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: wrong-gateway"
sudo mkdir -p /etc/network
sudo tee /etc/network/interfaces > /dev/null <<EOF
auto lo
iface lo inet loopback

auto eth0
iface eth0 inet static
    address 10.42.0.10
    netmask 255.255.255.0
    gateway 10.255.255.254
EOF


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."