#!/bin/bash
set -e
cat > /home/sandbox/test_script.sh <<'EOF'
#!/bin/bash
echo "$2 $1"
EOF
chmod +x /home/sandbox/test_script.sh

