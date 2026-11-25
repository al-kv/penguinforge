#!/bin/bash
set -e
cd /tmp/webroot
nohup python3 -m http.server 8000 --bind 127.0.0.1 >/tmp/httpd.log 2>&1 &
for i in 1 2 3 4 5; do
  if python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/index.html', timeout=1)" 2>/dev/null; then
    break
  fi
  sleep 1
done
python3 -c "import urllib.request; urllib.request.urlretrieve('http://127.0.0.1:8000/index.html', '/home/sandbox/output.txt')"

