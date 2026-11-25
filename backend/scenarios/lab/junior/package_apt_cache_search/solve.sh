#!/bin/bash
set -e
apt-cache search nginx* | head -n 100 > /home/sandbox/output.txt

