#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: dpkg-corrupted"
cat > /home/sandbox/status.txt <<'EOF'
Package: bash
Status: install ok installed
Version: 5.1-6ubuntu1

Package: coreutils
Status: install ok installed
Version: 8.32-4.1ubuntu1
EOF
sudo mv /home/sandbox/status.txt /home/sandbox/status.txt.broken


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."