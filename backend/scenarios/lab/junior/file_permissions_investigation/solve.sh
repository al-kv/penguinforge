#!/bin/bash
set -e
chmod 755 /opt/myapp/start.sh
chown sandbox:sandbox /opt/myapp/config.yaml
chmod 640 /opt/myapp/config.yaml
chmod 600 /opt/myapp/secret.key

cat > /home/sandbox/report.txt <<'REPEOF'
Missing +x: start.sh (was 644, needed 755)
Wrong owner: config.yaml (was root:root, needed sandbox:sandbox)
Too open: secret.key (was 644, needed 600)
REPEOF

