#!/bin/bash
set -e
cat > /home/sandbox/test_script.sh <<'EOF'
#!/bin/bash
var1="value1"
var2="value2"
echo "$var1 $var2"
EOF
chmod +x /home/sandbox/test_script.sh

