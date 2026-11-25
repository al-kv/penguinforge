#!/bin/bash
ATTACKER_IP="203.0.113.$((RANDOM % 200 + 1))"
cat > /var/log/apache2/access.log << EOF
192.168.1.10 - - [10/May/2026:10:15:30 +0000] "GET /index.html HTTP/1.1" 200 1234
192.168.1.10 - - [10/May/2026:10:15:31 +0000] "GET /style.css HTTP/1.1" 200 432
$ATTACKER_IP - - [10/May/2026:10:16:00 +0000] "GET /product.php?id=1' UNION SELECT user,password FROM users-- HTTP/1.1" 200 567
10.0.0.5 - - [10/May/2026:10:16:10 +0000] "GET /contact.html HTTP/1.1" 200 321
$ATTACKER_IP - - [10/May/2026:10:16:15 +0000] "GET /product.php?id=1 OR 1=1-- HTTP/1.1" 200 890
EOF
mkdir -p /home/sandbox
echo "$ATTACKER_IP" > /home/sandbox/.lab_expected
chown root:root /home/sandbox/.lab_expected
chmod 600 /home/sandbox/.lab_expected
