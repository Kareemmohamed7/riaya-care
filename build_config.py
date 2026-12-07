#!/usr/bin/env python3
# Regenerate js/config.js with demo quick-login credentials (never printed).
import json, os
base = {
    "url": "https://miaqhxmgclxiomurxomo.supabase.co",
    "key": "sb_publishable_LFyBtU1ZYSyu09g5fnrK-w_jTXo9zAE",
    "vapid": "BIp-jGZqCt3g3EW7tpbOjVhJ_qzbOGxohF0zPSZv_PRxrgp9cWbZfy65LvJ1rzGiPNwQlwy1JH_34_8S5m46yPM",
}
demo = {}
for role, email in (("patient", "fatma@riaya.app"), ("caregiver", "mohamed@riaya.app"), ("admin", "admin@riaya.app")):
    p = f"/tmp/riaya_{role}.pw"
    if os.path.exists(p):
        demo[role] = [email, open(p).read().strip()]
if demo:
    base["demo"] = demo
js = "const CFG=" + json.dumps(base, ensure_ascii=False) + ";\n"
open("/downloads/care2/js/config.js", "w", encoding="utf-8").write(js)
print("config.js written, demo roles:", list(demo))
