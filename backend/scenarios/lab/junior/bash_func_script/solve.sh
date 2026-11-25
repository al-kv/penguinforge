#!/bin/bash
set -e
cat > /home/sandbox/test_script.sh <<'EOF'
#!/bin/bash
greet() {
  echo "Hello, $1!"
}
greet "value"
EOF
chmod +x /home/sandbox/test_script.sh

