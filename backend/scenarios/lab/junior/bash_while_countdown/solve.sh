#!/bin/bash
set -e
cat > /home/sandbox/test_script.sh <<'EOF'
#!/bin/bash
i=1
while [ $i -ge 1 ]; do
  echo $i
  i=$((i-1))
done
EOF
chmod +x /home/sandbox/test_script.sh

