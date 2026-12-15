import base64, io, sys, tarfile
sys.path.insert(0, "scripts")
from chain import _box_shell

buf = io.BytesIO()
with tarfile.open(fileobj=buf, mode="w:gz") as tar:
    tar.add("frontend/dist", arcname="dist")
data = base64.b64encode(buf.getvalue()).decode()
_box_shell("mkdir -p /tmp/forgepact && rm -f /tmp/forgepact/dist.tgz.b64")
for i in range(0, len(data), 24000):
    _box_shell(f"printf '%s' '{data[i:i+24000]}' >> /tmp/forgepact/dist.tgz.b64")
print(_box_shell(
    "cd /tmp/forgepact && base64 -d dist.tgz.b64 > dist.tgz && rm -rf dist && tar xzf dist.tgz && "
    "curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8899/ || "
    "(cd dist && (python3 -m http.server 8899 >/tmp/forgepact/server.log 2>&1 &) && sleep 2 && "
    "curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8899/)"))

shots = [
    ("screenshot-intro.png", "1440,1700", ""),
    ("screenshot.png", "1440,1700", "#/overview"),
    ("screenshot-dashboard.png", "1440,1000", "#/dashboard"),
    ("screenshot-swap.png", "1440,1000", "#/swap"),
    ("screenshot-launchpad.png", "1440,1000", "#/launchpad"),
    ("screenshot-faucet.png", "1440,1000", "#/faucet"),
    ("screenshot-hp.png", "420,1400", ""),
    ("screenshot-hp-swap.png", "420,900", "#/swap"),
]
for name, size, route in shots:
    out = _box_shell(
        "google-chrome --headless=new --no-sandbox --disable-dev-shm-usage --disable-gpu "
        f"--window-size={size} --virtual-time-budget=30000 --hide-scrollbars "
        f"--screenshot=/tmp/forgepact/{name} 'http://127.0.0.1:8899/{route}' 2>&1 | tail -1; "
        f"stat -c%s /tmp/forgepact/{name}")
    print(name, out.strip().splitlines()[-1])

for name, _, _ in shots:
    size = int(_box_shell(f"stat -c%s /tmp/forgepact/{name}").strip())
    parts = []
    for off in range(0, size, 18000):
        b64 = _box_shell(
            f"dd if=/tmp/forgepact/{name} bs=1 skip={off} count=18000 2>/dev/null | base64 -w0").strip()
        parts.append(base64.b64decode(b64))
    raw = b"".join(parts)
    assert len(raw) == size, (name, len(raw), size)
    open(name, "wb").write(raw)
    print("saved", name, size)
