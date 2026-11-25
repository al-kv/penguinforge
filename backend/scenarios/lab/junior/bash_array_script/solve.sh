#!/bin/bash
set -e
cat > /home/sandbox/test_script.sh <<'EOF'
#!/bin/bash
arr=("item1_value" "item2_value" "item3_value")
for elem in "${arr[@]}"; do
  echo "$elem"
done
EOF
chmod +x /home/sandbox/test_script.sh

