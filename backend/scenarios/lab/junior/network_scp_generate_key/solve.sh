#!/bin/bash
set -e
ssh-keygen -t ed25519 -N "" -f /home/sandbox/private_key >/dev/null 2>&1 && cp /home/sandbox/private_key.pub /home/sandbox/public_key

