#!/bin/bash
set -e

# internal-сеть Docker не имеет default route, а k3s без него падает.
if ! ip route show default 2>/dev/null | grep -q default; then
    _ip=$(ip -4 addr show eth0 2>/dev/null | awk '/inet /{print $2}' | cut -d/ -f1)
    if [ -n "$_ip" ]; then
        _gw=$(echo "$_ip" | awk -F. '{print $1"."$2"."$3".1"}')
        ip route add default via "$_gw" dev eth0 2>/dev/null || true
    fi
fi
echo "Запуск k3s (native snapshotter, минимальный)"

sudo k3s server \
  --snapshotter native \
  --write-kubeconfig-mode 644 \
  --disable traefik \
  --disable coredns \
  --disable metrics-server \
  --disable local-storage \
  --disable servicelb \
  --flannel-backend=host-gw \
  --kubelet-arg=--fail-swap-on=false \
  --kubelet-arg=--cgroups-per-qos=false \
  --kubelet-arg=--enforce-node-allocatable="" &
K3S_PID=$!

echo -n "Ожидание API k3s..."
until k3s kubectl --kubeconfig /etc/rancher/k3s/k3s.yaml get --raw /readyz &>/dev/null; do
    sleep 2
    echo -n "."
done
echo " готово"

echo -n "Ожидание flannel..."
for i in $(seq 1 60); do
    [ -f /run/flannel/subnet.env ] && break
    sleep 1
    echo -n "."
done
echo " готово"

mkdir -p /home/sandbox/.kube
sudo cp /etc/rancher/k3s/k3s.yaml /home/sandbox/.kube/config
sudo chown -R sandbox:sandbox /home/sandbox/.kube
echo 'export KUBECONFIG=/home/sandbox/.kube/config' >> /home/sandbox/.bashrc

echo "Импорт pause и nginx..."
[ -f /tmp/pause.tar ] && k3s ctr images import /tmp/pause.tar && echo "pause OK"
[ -f /tmp/nginx-alpine.tar ] && k3s ctr images import /tmp/nginx-alpine.tar && echo "nginx OK"

echo "k3s готов."
while true; do sleep 3600; done
