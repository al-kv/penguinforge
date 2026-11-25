#!/bin/bash
# Wrapper для docker в offline-sandbox.
# --pull=false + блокировка registry в /etc/hosts = offline build.

REAL_DOCKER="/usr/bin/docker.real"

if [ ! -x "$REAL_DOCKER" ]; then
    echo "FATAL: $REAL_DOCKER not found" >&2
    exit 1
fi

if [ "$1" = "build" ]; then
    HAS_PULL=0
    for arg in "$@"; do
        case "$arg" in
            --pull|--pull=*) HAS_PULL=1 ;;
        esac
    done
    if [ "$HAS_PULL" = "1" ]; then
        exec "$REAL_DOCKER" "$@"
    else
        exec "$REAL_DOCKER" build --pull=false "${@:2}"
    fi
fi

exec "$REAL_DOCKER" "$@"
