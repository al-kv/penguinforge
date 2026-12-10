#!/bin/bash
name="$1"; d=$(mktemp -d)
python3 -c "import sys;sys.path.insert(0,'generator');import composer;composer.generate_multi_scenario(['$name'],'$d')" >/dev/null
docker run --rm --user 0 --memory=512m --memory-swap=512m --cpus=1 -v $d/scenario:/scenario:ro --entrypoint bash linux-mastery-sandbox:stable -c '
mkdir -p /home/sandbox; cd /home/sandbox
[ -f /scenario/setup.sh ] && bash /scenario/setup.sh
[ -f /scenario/break.sh ] && bash /scenario/break.sh
echo "=== CHECK1 (должен упасть)"; bash /scenario/check.sh; echo "rc=$?"
[ -f /scenario/fix.sh ] && bash /scenario/fix.sh
[ -f /scenario/solve.sh ] && bash /scenario/solve.sh
echo "=== CHECK2 (должен пройти)"; bash /scenario/check.sh; echo "rc=$?"
'
rm -rf $d
