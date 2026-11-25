FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive
ENV TERM=xterm-256color
ENV LANG=C.UTF-8
ENV LC_ALL=C.UTF-8

# Установка всех необходимых пакетов (включая vim и vim-nox)
RUN apt-get update && apt-get install -y --no-install-recommends \
    bash coreutils curl vim vim-nox git openssh-client build-essential \
    man-db manpages manpages-dev \
    sudo socat tmux ncurses-term \
    certbot nginx apache2 ansible docker.io \
    netcat-openbsd dnsutils iputils-ping lsof tree htop \
    nmap tcpdump net-tools iptables cron \
    iproute2 util-linux passwd isc-dhcp-client procps tar diffutils \
    less nano zip unzip gzip bzip2 xz-utils p7zip-full rsync wget \
    strace ltrace gdb ca-certificates \
    inotify-tools redis-server redis-tools sqlite3 traceroute logrotate python3-yaml \
    openssh-server mtr chrony initramfs-tools postgresql-client \
    && rm -rf /var/lib/apt/lists/* /var/cache/apt/*

# Делаем vi полноценным vim.nox
RUN update-alternatives --set vi /usr/bin/vim.nox

# НАСТРОЙКА TMUX
RUN echo 'set -g default-terminal "screen-256color"' >> /etc/tmux.conf && \
    echo 'set -ag terminal-overrides ",xterm-256color:RGB"' >> /etc/tmux.conf && \
    echo 'set -g mouse on' >> /etc/tmux.conf

# Создаём пользователя sandbox
RUN useradd -m -u 1000 sandbox && \
    echo "sandbox ALL=(ALL) NOPASSWD:ALL" >> /etc/sudoers

# Создаем правильные .vimrc (с поддержкой Bracketed Paste, UTF-8 и без захвата мыши)
RUN printf 'syntax on\nfiletype plugin indent on\nset background=dark\nset t_Co=256\nset encoding=utf-8\nset fileencoding=utf-8\nlet &t_BE = "\\e[?2004h"\nlet &t_PS = "\\e[200~"\nlet &t_PE = "\\e[201~"\n' > /root/.vimrc && \
    printf 'syntax on\nfiletype plugin indent on\nset background=dark\nset t_Co=256\nset encoding=utf-8\nset fileencoding=utf-8\nlet &t_BE = "\\e[?2004h"\nlet &t_PS = "\\e[200~"\nlet &t_PE = "\\e[201~"\n' > /home/sandbox/.vimrc && \
    chown sandbox:sandbox /home/sandbox/.vimrc
# PS1 и LS_COLORS
RUN printf '%s\n' \
  'export PS1="\[\e[01;32m\]sandbox\[\e[00m\]:\[\e[01;34m\]\w\[\e[00m\]\$ "' \
  'export LS_COLORS="di=1;34:ln=1;36:so=1;35:pi=33:ex=1;32:bd=1;33:cd=1;33:su=37;41:sg=30;43:tw=30;42:ow=34;42:st=37;44"' \
  'export COLORTERM=truecolor' \
  >> /etc/bash.bashrc
# Алиасы и жесткая установка PS1 в личные .bashrc
RUN echo 'export PS1="\[\e[01;32m\]sandbox\[\e[00m\]:\[\e[01;34m\]\w\[\e[00m\]\$ "' >> /root/.bashrc && \
    echo 'export PS1="\[\e[01;32m\]sandbox\[\e[00m\]:\[\e[01;34m\]\w\[\e[00m\]\$ "' >> /home/sandbox/.bashrc && \
    echo 'alias ls="ls --color=auto"' >> /root/.bashrc && \
    echo 'alias ll="ls -alF --color=auto"' >> /root/.bashrc && \
    echo 'alias ls="ls --color=auto"' >> /home/sandbox/.bashrc && \
    echo 'alias ll="ls -alF --color=auto"' >> /home/sandbox/.bashrc
USER sandbox
WORKDIR /home/sandbox

CMD ["bash", "-c", "while true; do sleep 3600; done"]
