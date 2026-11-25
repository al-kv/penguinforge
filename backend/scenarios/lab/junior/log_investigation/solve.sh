#!/bin/bash
set -e
cat > /home/sandbox/report.txt <<'REPEOF'
Culprit service: payment-service
Error count: 45
Top error: Connection refused to db-payments:5432
REPEOF

