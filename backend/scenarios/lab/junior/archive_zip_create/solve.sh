#!/bin/bash
set -e
cd /home/sandbox && python3 -m zipfile -c archive.tar.gz.zip testfile.txt

