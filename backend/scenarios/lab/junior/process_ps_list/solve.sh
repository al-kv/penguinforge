#!/bin/bash
set -e
ps aux | grep "bash" | grep -v grep > /home/sandbox/output.txt

