#!/bin/bash
set -e
set -m
sleep 1m &
jobs > /home/sandbox/output.txt
kill %1 2>/dev/null || true

