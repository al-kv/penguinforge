#!/bin/bash
set -e
sleep 100 &
pid=$!
echo $pid > /home/sandbox/app.pid
kill $pid
echo "terminated" > /home/sandbox/result.txt

