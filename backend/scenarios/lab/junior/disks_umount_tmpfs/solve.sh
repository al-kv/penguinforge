#!/bin/bash
set -e
sudo sed -i '\|/mnt/data|d' /etc/fstab
