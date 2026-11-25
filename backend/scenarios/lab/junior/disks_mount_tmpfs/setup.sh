#!/bin/bash
set -e
echo "🛠️ Подготовка лабораторной среды: disks_mount_tmpfs"
sudo mkdir -p /mnt/data
sudo sed -i '\|/mnt/data|d' /etc/fstab

echo "✅ Лабораторная среда готова к работе."