#!/bin/bash
set -e
cat > /home/sandbox/test_script.sh <<'EOF'
#!/bin/bash
while IFS= read -r line; do
  echo "myprefix$line"
done < "source.txt"
EOF
chmod +x /home/sandbox/test_script.sh

