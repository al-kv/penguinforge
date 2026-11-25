#!/bin/bash
set -e
cat > /home/sandbox/test_script.sh <<'EOF'
#!/bin/bash
if [ -f "target.txt" ]; then
  echo "exists"
else
  echo "not exists"
fi
EOF
chmod +x /home/sandbox/test_script.sh

