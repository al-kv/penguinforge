#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: disks_umount_tmpfs"
sudo mkdir -p /mnt/data
sudo sed -i '\|/mnt/data|d' /etc/fstab
echo "tmpfs /mnt/data tmpfs rw,size=20M 0 0" | sudo tee -a /etc/fstab

echo "✅ Лабораторная среда готова к работе."