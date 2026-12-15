"""ForgePact deploy/test helper. Signing local, RPC via Simular Box shell
(VM egress proxy drops large RPC responses). Keys never printed."""
import base64, json, os, subprocess, sys, time
from eth_account import Account
from eth_utils import keccak, to_checksum_address

CLIENT = "/home/hatch/workspace/custom-connectors/custom.simular-box/bin/client.py"
RPC_URL = "https://rpc.testnet.liteforge.zeeve.net/"
CHAIN_ID = 4441
BUYER_KEY = os.path.expanduser("~/workspace/.secrets/litvm-wallet.key")
SELLER_KEY = os.path.expanduser("~/workspace/.secrets/forgepact-seller.key")

def _box_shell(command):
    with open("/tmp/box_args.json", "w") as f:
        json.dump({"command": command}, f)
    out = subprocess.run([sys.executable, CLIENT, "call-tool", "--name", "shell",
                          "--arguments-file", "/tmp/box_args.json"],
                         capture_output=True, text=True, timeout=300)
    if out.returncode != 0:
        raise RuntimeError("box shell failed: " + out.stderr[-400:])
    return json.loads(out.stdout)["content"][0]["text"].split("[exit status")[0]

def rpc(method, params):
    payload = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params})
    b64 = base64.b64encode(payload.encode()).decode()
    text = _box_shell(f"echo {b64} | base64 -d | curl -s -m 60 -H 'Content-Type: application/json' --data-binary @- {RPC_URL}")
    out = json.loads(text)
    if "error" in out:
        raise RuntimeError(f"{method}: {out['error']}")
    return out["result"]

def account(keyfile):
    return Account.from_key(open(keyfile).read().strip())

def selector(sig):
    return keccak(text=sig)[:4]

def enc_uint(n):
    return int(n).to_bytes(32, "big")

def enc_addr(a):
    return bytes(12) + bytes.fromhex(a[2:])

def enc_string(s):
    b = s.encode()
    pad = (32 - len(b) % 32) % 32
    return enc_uint(len(b)) + b + bytes(pad)

def call(to, data, sender=None):
    obj = {"to": to, "data": "0x" + data.hex()}
    if sender:
        obj["from"] = sender
    return rpc("eth_call", [obj, "latest"])

def words(hexstr):
    h = hexstr[2:]
    return [int(h[i:i+64], 16) for i in range(0, len(h), 64)]

def send(keyfile, to, value, data, gas=600_000):
    acct = account(keyfile)
    nonce = int(rpc("eth_getTransactionCount", [acct.address, "pending"]), 16)
    gas_price = int(rpc("eth_gasPrice", []), 16)
    tx = {"nonce": nonce, "gasPrice": gas_price, "gas": gas,
          "value": value, "data": data, "chainId": CHAIN_ID}
    if to:
        tx["to"] = to_checksum_address(to)
    signed = acct.sign_transaction(tx)
    txhash = rpc("eth_sendRawTransaction", ["0x" + signed.raw_transaction.hex()])
    for _ in range(40):
        rcpt = rpc("eth_getTransactionReceipt", [txhash])
        if rcpt:
            if rcpt["status"] != "0x1":
                raise RuntimeError("tx reverted: " + txhash)
            return txhash, rcpt
        time.sleep(3)
    raise RuntimeError("no receipt: " + txhash)

def balance(addr):
    return int(rpc("eth_getBalance", [addr, "latest"]), 16)
