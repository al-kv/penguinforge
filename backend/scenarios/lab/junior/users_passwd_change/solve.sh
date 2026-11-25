#!/bin/bash
set -e
echo "sandbox:newpassword" | sudo chpasswd && echo "changed" > /home/sandbox/result.txt

