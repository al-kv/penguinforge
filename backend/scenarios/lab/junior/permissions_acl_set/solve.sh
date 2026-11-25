#!/bin/bash
set -e
chmod 640 /home/sandbox/testfile.txt
stat /home/sandbox/testfile.txt > /home/sandbox/output.txt

