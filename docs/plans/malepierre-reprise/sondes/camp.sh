cd /tmp/wt-r; timeout 7000 npx tsx /tmp/r/camp.mts $1 $2 plein /tmp/camp-$1.jsonl > /tmp/camp-$1.log 2>&1; echo "code $?" >> /tmp/camp-$1.log
