# Sysbox setup

Heavy labs (Docker / Kubernetes / systemd) run as Docker containers with the
Sysbox runtime, not as Kubernetes pods.

Requirements:
- Ubuntu 22.04 or 24.04 (24.04 needs kernel 6.8+), cgroup v2
- Docker installed and running
- fuse3 installed (provides fusermount3)

Install:
    wget https://github.com/nestybox/sysbox/releases/download/v0.7.2/sysbox-ce_0.7.2.linux_amd64.deb
    sudo apt-get install -y ./sysbox-ce_0.7.2.linux_amd64.deb

Verify:
    docker info --format '{{json .Runtimes}}' | grep sysbox

Wire the controller:
- mount /var/run/docker.sock into sandbox-controller
- set USE_DOCKER_HEAVY=1 and SANDBOX_RUNTIME=sysbox-runc

Security:
- docker.sock equals host root; keep controller internal, rotate INTERNAL_TOKEN
- keep ALLOW_PRIVILEGED_SANDBOXES=0
- heavy containers use an internal Docker network (no internet)

Known pitfalls:
- keep enable_unprivileged_ports=true in containerd (non-root nginx frontend)
- start-docker.sh uses the overlay2 storage driver
- k3s inside the sandbox: use --disable local-storage

## Публичная конфигурация и docker.sock

В публичной версии k8s/base/sandbox-controller.yaml сокет Docker не монтируется.
Поэтому тяжёлые лабы (Docker, Kubernetes, systemd) по умолчанию не работают — так и задумано.

Чтобы их включить, применяйте k8s/base/sandbox-controller.prod.yaml вместо публичного файла.
Только на выделенном сервере: доступ к /var/run/docker.sock равен правам root на хосте.
