p = '/downloads/care2/t2.js'
s = open(p).read()
line = "  await c.send('Emulation.setDeviceMetricsOverride', { width: 412, height: 860, deviceScaleFactor: 1, mobile: true });\n"
if line in s:
    s = s.replace(line, "")
    open(p, 'w').write(s)
    print('removed emulation override')
else:
    print('override line not found')
