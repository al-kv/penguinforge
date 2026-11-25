#!/bin/bash
set -e
sudo useradd -m -d /home/sandbox_user -s /bin/bash sandbox_user
echo "sandbox_user:password" | sudo chpasswd

