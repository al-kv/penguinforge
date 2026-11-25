BACKEND_DIR := backend
SANDBOX_DIR := k8s/sandbox-image
GENERATOR_DIR := generator
AI_TUTOR_DIR := ai-tutor
K3S_IMAGES_DIR := /var/lib/rancher/k3s/agent/images

VERSION := $(shell date +%y%m%d-%H%M%S)-$(shell git rev-parse --short HEAD)

APP_IMAGE := linux-mastery-app:latest
SANDBOX_IMAGE := linux-mastery-sandbox:stable

CKA_IMAGE := linux-mastery-sandbox-cka:stable
SYSTEMD_IMAGE := linux-mastery-sandbox-systemd:stable
DOCKER_IMAGE := linux-mastery-sandbox-docker:stable
TF_IMAGE := linux-mastery-sandbox-terraform:stable

QUEST_IMAGE := linux-mastery-quest-generator:latest
AI_TUTOR_IMAGE := linux-mastery-ai-tutor:latest
GENERATOR_IMAGE := linux-mastery-generator:latest

K3S_NS := k8s.io
NAMESPACE := linux-mastery

.PHONY: build import deploy clean-old clean
.PHONY: build-cka build-systemd build-docker build-tf build-quest build-ai-tutor build-generator
.PHONY: import-cka import-systemd import-docker import-tf import-quest import-ai-tutor import-generator
.PHONY: deploy-quest deploy-ai-tutor deploy-generator sandboxes-all

# ------------------------------------------------------------
# Ядро: backend + основной sandbox
# ------------------------------------------------------------
build:
	@echo "=== BUILD APP $(APP_IMAGE) ==="
	cd $(BACKEND_DIR) && sudo docker build -t $(APP_IMAGE) .
	sudo docker tag $(APP_IMAGE) linux-mastery-app:latest

	@echo "=== BUILD SANDBOX $(SANDBOX_IMAGE) ==="
	cd $(SANDBOX_DIR) && sudo docker build -t $(SANDBOX_IMAGE) .
	sudo docker tag $(SANDBOX_IMAGE) linux-mastery-sandbox:stable
	@echo "✅ Build done"

import: build
	@echo "=== SAVING IMAGES TO K3S AUTO-IMPORT DIR ==="
	sudo mkdir -p $(K3S_IMAGES_DIR)
	sudo docker save linux-mastery-app:latest -o $(K3S_IMAGES_DIR)/app-latest.tar
        sudo docker save linux-mastery-sandbox:stable -o $(K3S_IMAGES_DIR)/sandbox-stable.tar
	@echo "=== IMPORTING INTO RUNNING K3S ==="
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/app-latest.tar
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/sandbox-stable.tar
	@echo "=== PINNING ==="
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/linux-mastery-app:latest io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/linux-mastery-sandbox:stable io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned
	@echo "✅ Import done"

deploy: import
	@echo "=== RESTART APP ==="
	sudo kubectl rollout restart deployment/app -n $(NAMESPACE)
	sudo kubectl rollout status deployment/app -n $(NAMESPACE) --timeout=120s
	@echo "=== CLEAN OLD VERSIONED IMAGES (keep 2) ==="
	@$(MAKE) clean-old
	@echo "✅ Deploy done"

# ------------------------------------------------------------
# Sandbox-образы (systemd, docker, cka, terraform)
# ------------------------------------------------------------
build-systemd:
	cd $(SANDBOX_DIR) && sudo docker build -t $(SYSTEMD_IMAGE) -f Dockerfile.systemd .
import-systemd: build-systemd
	sudo mkdir -p $(K3S_IMAGES_DIR)
	sudo docker save $(SYSTEMD_IMAGE) -o $(K3S_IMAGES_DIR)/systemd.tar
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/systemd.tar
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/$(SYSTEMD_IMAGE) io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned

build-docker:
	cd $(SANDBOX_DIR) && sudo docker build -t $(DOCKER_IMAGE) -f Dockerfile.docker .
import-docker: build-docker
	sudo mkdir -p $(K3S_IMAGES_DIR)
	sudo docker save $(DOCKER_IMAGE) -o $(K3S_IMAGES_DIR)/docker.tar
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/docker.tar
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/$(DOCKER_IMAGE) io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned

build-cka:
	cd $(SANDBOX_DIR) && sudo docker build -t $(CKA_IMAGE) -f Dockerfile.cka .
import-cka: build-cka
	sudo mkdir -p $(K3S_IMAGES_DIR)
	sudo docker save $(CKA_IMAGE) -o $(K3S_IMAGES_DIR)/cka.tar
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/cka.tar
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/$(CKA_IMAGE) io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned

build-tf:
	cd $(SANDBOX_DIR) && sudo docker build -t $(TF_IMAGE) -f Dockerfile.terraform .
import-tf: build-tf
	sudo mkdir -p $(K3S_IMAGES_DIR)
	sudo docker save $(TF_IMAGE) -o $(K3S_IMAGES_DIR)/terraform.tar
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/terraform.tar
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/$(TF_IMAGE) io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned

sandboxes-all: import-systemd import-docker import-cka import-tf
	@echo "✅ All sandbox images saved to auto-import dir"

# ------------------------------------------------------------
# Генератор и квесты
# ------------------------------------------------------------
build-generator:
	cd $(GENERATOR_DIR) && sudo docker build -t $(GENERATOR_IMAGE) .
import-generator: build-generator
	sudo mkdir -p $(K3S_IMAGES_DIR)
	sudo docker save $(GENERATOR_IMAGE) -o $(K3S_IMAGES_DIR)/generator.tar
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/generator.tar
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/$(GENERATOR_IMAGE) io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned

deploy-generator: import-generator
	sudo kubectl rollout restart deployment/generator -n $(NAMESPACE)
	sudo kubectl rollout status deployment/generator -n $(NAMESPACE) --timeout=120s

build-quest:
	cd $(GENERATOR_DIR) && sudo docker build -t $(QUEST_IMAGE) -f Dockerfile.quest .
import-quest: build-quest
	sudo mkdir -p $(K3S_IMAGES_DIR)
	sudo docker save $(QUEST_IMAGE) -o $(K3S_IMAGES_DIR)/quest-generator.tar
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/quest-generator.tar
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/$(QUEST_IMAGE) io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned

deploy-quest: import-quest
	sudo kubectl apply -f k8s/cronjobs/quest-generator.yaml

# ------------------------------------------------------------
# AI‑Tutor
# ------------------------------------------------------------
build-ai-tutor:
	cd $(AI_TUTOR_DIR) && sudo docker build -t $(AI_TUTOR_IMAGE) .
import-ai-tutor: build-ai-tutor
	sudo mkdir -p $(K3S_IMAGES_DIR)
	sudo docker save $(AI_TUTOR_IMAGE) -o $(K3S_IMAGES_DIR)/ai-tutor.tar
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/ai-tutor.tar
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/$(AI_TUTOR_IMAGE) io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned

deploy-ai-tutor: import-ai-tutor
	sudo kubectl rollout restart deployment/ai-tutor -n $(NAMESPACE)
	sudo kubectl rollout status deployment/ai-tutor -n $(NAMESPACE) --timeout=120s


build-app:
	@echo "=== BUILD APP (latest) ==="
	cd $(BACKEND_DIR) && sudo docker build -t linux-mastery-app:latest .

deploy-app: build-app
	@echo "=== SAVE APP IMAGE TO AUTO-IMPORT DIR ==="
	sudo mkdir -p $(K3S_IMAGES_DIR)
	sudo docker save linux-mastery-app:latest -o $(K3S_IMAGES_DIR)/app-latest.tar
	@echo "=== IMPORT INTO RUNNING K3S ==="
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/app-latest.tar
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/linux-mastery-app:latest io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned
	@echo "=== RESTART APP ==="
	sudo kubectl rollout restart deployment/app -n $(NAMESPACE)
	sudo kubectl rollout status deployment/app -n $(NAMESPACE) --timeout=120s
# ------------------------------------------------------------
# Frontend
# ------------------------------------------------------------
FRONTEND_DIR := frontend
FRONTEND_IMAGE := linux-mastery-frontend:v1.0.5

.PHONY: build-frontend import-frontend deploy-frontend

build-frontend:
	cd $(FRONTEND_DIR) && sudo docker build -t $(FRONTEND_IMAGE) .

import-frontend: build-frontend
	sudo mkdir -p $(K3S_IMAGES_DIR)
	sudo docker save $(FRONTEND_IMAGE) -o $(K3S_IMAGES_DIR)/frontend.tar
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/frontend.tar
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/$(FRONTEND_IMAGE) io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned

deploy-frontend:
	TAG=$$(date +%Y%m%d-%H%M%S); \
	cd frontend && sudo docker build -t linux-mastery-frontend:$$TAG . && \
	sudo docker save linux-mastery-frontend:$$TAG -o /var/lib/rancher/k3s/agent/images/frontend.tar && \
	sudo k3s ctr --namespace=k8s.io images import /var/lib/rancher/k3s/agent/images/frontend.tar && \
	sudo k3s ctr --namespace=k8s.io images label docker.io/library/linux-mastery-frontend:$$TAG io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned && \
	sudo kubectl set image deployment/frontend frontend=linux-mastery-frontend:$$TAG -n linux-mastery && \
	sudo kubectl rollout status deployment/frontend -n linux-mastery --timeout=120s

clean-old:
	@echo "=== Docker prune dangling ==="
	sudo docker image prune -f
	@echo "=== Remove old versioned app images (keep 2) ==="
	@sudo crictl images -o json \
	        | jq -r '.images[] | select(.repoTags[]? | test("docker.io/library/linux-mastery-app:") and (test(":(?!latest$$)")?) ) | .id' \
	        | tail -n +3 | xargs -r sudo crictl rmi 2>/dev/null || true
	@echo "=== Remove old versioned sandbox images (keep 2) ==="
	@sudo crictl images -o json \
	        | jq -r '.images[] | select(.repoTags[]? | test("docker.io/library/linux-mastery-sandbox:") and (test(":(?!stable$$)")?) ) | .id' \
	        | tail -n +3 | xargs -r sudo crictl rmi 2>/dev/null || true

clean: clean-old
	sudo docker system prune -f
safe-clean:
	@echo "=== Pinning critical images ==="
	@for img in \
	  linux-mastery-app:latest \
	  linux-mastery-sandbox:stable \
	  linux-mastery-generator:latest \
	  linux-mastery-quest-generator:latest \
	  linux-mastery-ai-tutor:latest \
	  linux-mastery-sandbox-cka:stable \
	  linux-mastery-sandbox-docker:stable \
	  linux-mastery-sandbox-systemd:stable \
	  linux-mastery-sandbox-terraform:stable; do \
	    sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/$$img io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned 2>/dev/null || true; \
	done
	@echo "=== Remove dangling images ==="
	sudo crictl rmi $$(sudo crictl images -q --filter 'dangling=true') 2>/dev/null || true
	@echo "=== Docker prune ==="
	sudo docker image prune -f
	@echo "=== Journal vacuum to 100M ==="
	sudo journalctl --vacuum-size=100M
	@echo "=== Remove old syslog archives (>1 day) ==="
	sudo find /var/log -name "syslog.*.gz" -mtime +1 -delete
	@echo "✅ Safe clean done"

# ------------------------------------------------------------
# Sandbox-controller
# ------------------------------------------------------------
SANDBOX_CONTROLLER_DIR := sandbox-controller
SANDBOX_CONTROLLER_IMAGE := linux-mastery-sandbox-controller:latest

.PHONY: build-sandbox-controller import-sandbox-controller deploy-sandbox-controller

build-sandbox-controller:
	cd $(SANDBOX_CONTROLLER_DIR) && sudo docker build -t $(SANDBOX_CONTROLLER_IMAGE) .

import-sandbox-controller: build-sandbox-controller
	sudo mkdir -p $(K3S_IMAGES_DIR)
	sudo docker save $(SANDBOX_CONTROLLER_IMAGE) -o $(K3S_IMAGES_DIR)/sandbox-controller.tar
	sudo k3s ctr --namespace=$(K3S_NS) images import $(K3S_IMAGES_DIR)/sandbox-controller.tar
	sudo k3s ctr --namespace=$(K3S_NS) images label docker.io/library/$(SANDBOX_CONTROLLER_IMAGE) io.cri-containerd.pinned=true io.cattle.k3s.pinned=pinned 2>/dev/null || true

deploy-sandbox-controller: import-sandbox-controller
	sudo kubectl rollout restart deployment/sandbox-controller -n $(NAMESPACE)
	sudo kubectl rollout status deployment/sandbox-controller -n $(NAMESPACE) --timeout=180s

# ------------------------------------------------------------
# Полный деплой бэкенд-стека (app + worker + sandbox-controller)
# ------------------------------------------------------------
.PHONY: deploy-backend-all

deploy-backend-all: import
	@echo "=== RESTART APP ==="
	sudo kubectl rollout restart deployment/app -n $(NAMESPACE)
	sudo kubectl rollout status deployment/app -n $(NAMESPACE) --timeout=180s
	@echo "=== RESTART WORKER ==="
	sudo kubectl rollout restart deployment/worker -n $(NAMESPACE)
	sudo kubectl rollout status deployment/worker -n $(NAMESPACE) --timeout=180s
	@echo "=== RESTART SANDBOX-CONTROLLER ==="
	$(MAKE) deploy-sandbox-controller
	@echo "✅ deploy-backend-all done"

.PHONY: postdeploy
postdeploy:
	@echo "=== cleanup after deploy ==="
	@sudo rm -f /var/lib/rancher/k3s/agent/images/*.tar
	-@ids=$$(sudo crictl images -q --filter dangling=true 2>/dev/null); if [ -n "$$ids" ]; then sudo crictl rmi $$ids; fi
	@df -h / | tail -1
