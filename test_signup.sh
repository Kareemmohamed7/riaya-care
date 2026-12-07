#!/bin/bash
K=sb_publishable_LFyBtU1ZYSyu09g5fnrK-w_jTXo9zAE
U=https://miaqhxmgclxiomurxomo.supabase.co
ADMPW=$(cat /tmp/riaya_admin.pw)
ATOK=$(curl -s -m 20 -X POST "$U/auth/v1/token?grant_type=password" -H "apikey: $K" -H "Content-Type: application/json" -d "{\"email\":\"admin@riaya.app\",\"password\":\"$ADMPW\"}" | python3 -c "import sys,json;print(json.load(sys.stdin).get('access_token',''))")
echo "admin token: ${#ATOK} chars"

echo "--- signup test (new patient):"
NEW=$(curl -s -m 20 -X POST "$U/auth/v1/signup" -H "apikey: $K" -H "Content-Type: application/json" -d '{"email":"test.signup@riaya.app","password":"Test1234!x","data":{"role":"patient","name":"تست التسجيل","age":"72","phone":"01011112222"}}')
echo "$NEW" | python3 -c "import sys,json;d=json.load(sys.stdin);print('session:',bool(d.get('access_token')),'id:',d.get('id') or (d.get('user') or {}).get('id'))"
NTOK=$(echo "$NEW" | python3 -c "import sys,json;print(json.load(sys.stdin).get('access_token',''))")
if [ -n "$NTOK" ]; then
  echo "--- new user profile (via own token):"
  curl -s -m 15 "$U/rest/v1/profiles?select=role,name,code" -H "apikey: $K" -H "Authorization: Bearer $NTOK" | head -c 200; echo
  echo "--- new user fixed contacts:"
  curl -s -m 15 "$U/rest/v1/contacts?select=name,fixed" -H "apikey: $K" -H "Authorization: Bearer $NTOK" | head -c 200; echo
fi

echo "--- admin sees all users:"
curl -s -m 15 "$U/rest/v1/profiles?select=email,role" -H "apikey: $K" -H "Authorization: Bearer $ATOK" | head -c 400; echo

echo "--- cleanup test users:"
for em in test.signup@riaya.app probe.test@riaya.app; do
  ID=$(curl -s -m 15 "$U/rest/v1/profiles?select=id&email=eq.$em" -H "apikey: $K" -H "Authorization: Bearer $ATOK" | python3 -c "import sys,json;d=json.load(sys.stdin);print(d[0]['id'] if d else '')")
  if [ -n "$ID" ]; then
    curl -s -m 15 -o /dev/null -w "$em delete: %{http_code}\n" -X POST "$U/rest/v1/rpc/admin_delete_user" -H "apikey: $K" -H "Authorization: Bearer $ATOK" -H "Content-Type: application/json" -d "{\"u\":\"$ID\"}"
  else
    echo "$em: no profile found"
  fi
done
echo "--- users after cleanup:"
curl -s -m 15 "$U/rest/v1/profiles?select=email,role" -H "apikey: $K" -H "Authorization: Bearer $ATOK" | head -c 400; echo
