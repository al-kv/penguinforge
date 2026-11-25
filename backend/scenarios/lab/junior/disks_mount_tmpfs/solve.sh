#!/bin/bash
set -e
sudo sed -i '\|/mnt/data|d' /etc/fstab
echo "tmpfs /mnt/data tmpfs rw,size=20M 0 0" | sudo tee -a /etc/fstab

