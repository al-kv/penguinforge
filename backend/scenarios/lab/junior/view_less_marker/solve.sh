#!/bin/bash
set -e
less /home/sandbox/source.txt >/dev/null 2>&1
echo "viewed" > /home/sandbox/marker

