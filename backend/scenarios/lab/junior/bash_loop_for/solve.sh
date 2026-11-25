#!/bin/bash
set -e
cat > /home/sandbox/test_script.sh <<'EOF'
#!/bin/bash
for item in "item1_value" "item2_value" "item3_value"; do
  echo "$item"
done
EOF
chmod +x /home/sandbox/test_script.sh

