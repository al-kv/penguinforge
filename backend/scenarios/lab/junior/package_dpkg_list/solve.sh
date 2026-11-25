#!/bin/bash
set -e
dpkg -l | head -n 100 > /home/sandbox/output.txt

