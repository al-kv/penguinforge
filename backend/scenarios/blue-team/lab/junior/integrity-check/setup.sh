#!/bin/bash
# Только безопасные файлы, не ломающие систему
CANDIDATES=("/usr/bin/yes" "/usr/bin/cut" "/usr/bin/sha256sum")
PICKED=${CANDIDATES[$RANDOM % ${#CANDIDATES[@]}]}
echo "# injected" >> "$PICKED"

mkdir -p /home/sandbox
echo "$PICKED" > /home/sandbox/.lab_expected
chown root:root /home/sandbox/.lab_expected
chmod 600 /home/sandbox/.lab_expected
