#!/bin/bash
set -e

echo "Starting Docker daemon with overlay2 driver..."
sudo dockerd --storage-driver=overlay2 --host=unix:///var/run/docker.sock &>/home/sandbox/dockerd.log &

echo "Waiting for Docker to be ready..."
until docker info >/dev/null 2>&1; do
    sleep 1
done
echo "Docker daemon is ready."

echo "Loading pre-baked images..."
for img_tar in /opt/docker-images/*.tar; do
    [ -f "$img_tar" ] || continue
    sudo docker load -i "$img_tar" >/dev/null 2>&1 || true
done
echo "Pre-baked images loaded."

echo "Creating aliases..."
sudo docker tag alpine-with-curl:3.18 alpine:3.18 2>/dev/null || true
sudo docker tag alpine-with-curl:3.18 alpine:latest 2>/dev/null || true
sudo docker tag ubuntu-with-nginx:22.04 ubuntu:22.04 2>/dev/null || true
sudo docker tag ubuntu-certbot:22.04 ubuntu:22.04 2>/dev/null || true
sudo docker tag ubuntu-certbot:22.04 ubuntu:latest 2>/dev/null || true
sudo docker tag ubuntu-with-nginx:22.04 ubuntu:latest 2>/dev/null || true
sudo docker tag redis:7-alpine redis:latest 2>/dev/null || true
sudo docker tag nginx:alpine nginx:latest 2>/dev/null || true
echo "Aliases created."

echo "Warm-up skipped (not needed with overlay2)."

# МАРКЕР ГОТОВНОСТИ — backend ждёт этот файл.
# docker info отвечает ЗАДОЛГО до того, как образы загружены.
sudo touch /tmp/.docker-ready

echo "Ready."
