#!/bin/bash
K=sb_publishable_LFyBtU1ZYSyu09g5fnrK-w_jTXo9zAE
PW=$(cat /tmp/riaya_patient.pw)
TOK=$(curl -s -m 20 -X POST "https://miaqhxmgclxiomurxomo.supabase.co/auth/v1/token?grant_type=password" -H "apikey: $K" -H "Content-Type: application/json" -d "{\"email\":\"fatma@riaya.app\",\"password\":\"$PW\"}" | python3 -c "import sys,json;print(json.load(sys.stdin).get('access_token',''))")
echo "logs in db:"
curl -s -m 15 "https://miaqhxmgclxiomurxomo.supabase.co/rest/v1/logs?select=time,status,date&order=time" -H "apikey: $K" -H "Authorization: Bearer $TOK" | head -c 300
echo
echo "meds count:"
curl -s -m 15 "https://miaqhxmgclxiomurxomo.supabase.co/rest/v1/meds?select=name" -H "apikey: $K" -H "Authorization: Bearer $TOK" | python3 -c "import sys,json;print(len(json.load(sys.stdin)))"
