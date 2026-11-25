#!/bin/bash
set -e
cat > /home/sandbox/test_script.sh <<'EOF'
#!/bin/bash
echo "Hello, word!"
EOF
chmod +x /home/sandbox/test_script.sh

