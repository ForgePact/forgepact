"""Verify suite contract sources on the LiteForge Blockscout explorer
via standard JSON input, exact deployment settings:
solc v0.8.26+commit.8a97fa7a, optimizer 200, viaIR, Shanghai, MIT.
"""
import json, subprocess, sys, time

EXPLORER = "https://explorer.testnet.liteforge.zeeve.net"
COMPILER = "v0.8.26+commit.8a97fa7a"

# (file, contract, address, constructor args hex or None for autodetect)
suite = json.load(open("deployments/suite.json"))
c = suite["contracts"]
TARGETS = [
    ("ForgeToken", "ForgeToken", c["ForgeToken"]),
    ("WzkLTC", "WzkLTC", c["WzkLTC"]),
    ("ForgeDEX", "ForgeFactory", c["ForgeFactory"]),
    ("ForgeDEX", "ForgeRouter", c["ForgeRouter"]),
    ("ForgeLaunchpad", "ForgeLaunchpad", c["ForgeLaunchpad"]),
    ("ForgeEscrowV2", "ForgeEscrowV2", c["ForgeEscrowV2"]),
    ("ForgeSuite", "ForgeInvoice", c["ForgeInvoice"]),
    ("ForgeSuite", "ForgeRetainer", c["ForgeRetainer"]),
    ("ForgeSuite", "ForgeCertificate", c["ForgeCertificate"]),
    ("ForgeSuite", "ForgeReputation", c["ForgeReputation"]),
]
# Pairs + launched tokens are created by factory/launchpad; verify those too
# when present in suite.json.
for pair_name, pair_addr in suite.get("pairs", {}).items():
    TARGETS.append(("ForgeDEX", "ForgePair", pair_addr))
for sym, tok in suite.get("launchedTokens", {}).items():
    TARGETS.append(("ForgeLaunchpad", "ForgeLaunchToken", tok))

def curl(args):
    out = subprocess.run(["curl", "-s", "-m", "120", "-A", "curl/8.5.0"] + args,
                         capture_output=True, text=True)
    return out.stdout

def is_verified(addr):
    body = curl([f"{EXPLORER}/api/v2/smart-contracts/{addr}"])
    try:
        return json.loads(body).get("is_verified") is True
    except Exception:
        return False

def verify(file_name, contract, addr):
    if is_verified(addr):
        print(contract, addr, "already verified")
        return True
    import urllib.parse
    source = open(f"contracts/{file_name}.sol").read()
    std_input = {
        "language": "Solidity",
        "sources": {f"{file_name}.sol": {"content": source}},
        "settings": {
            "optimizer": {"enabled": True, "runs": 200},
            "evmVersion": "shanghai",
            "viaIR": True,
            "outputSelection": {"*": {"*": ["abi", "evm.bytecode", "evm.deployedBytecode"]}},
        },
    }
    params = {
        "module": "contract", "action": "verifysourcecode",
        "codeformat": "solidity-standard-json-input",
        "contractaddress": addr,
        "contractname": f"{file_name}.sol:{contract}",
        "compilerversion": COMPILER,
        "licenseType": "3",
        "sourceCode": json.dumps(std_input),
    }
    with open("/tmp/verify-form.txt", "w") as f:
        f.write(urllib.parse.urlencode(params))
    body = curl(["-X", "POST", f"{EXPLORER}/api", "--data-binary", "@/tmp/verify-form.txt"])
    print(contract, addr, "submit:", body[:200])
    try:
        guid = json.loads(body).get("result")
    except Exception:
        guid = None
    for _ in range(30):
        time.sleep(6)
        if guid:
            status = curl([f"{EXPLORER}/api?module=contract&action=checkverifystatus&guid={guid}"])
            if "Pass - Verified" in status:
                print(contract, addr, "VERIFIED")
                return True
            if "Fail" in status:
                print(contract, addr, "FAILED:", status[:200])
                return False
        if is_verified(addr):
            print(contract, addr, "VERIFIED")
            return True
    print(contract, addr, "NOT verified after polling")
    return False

if __name__ == "__main__":
    only = sys.argv[1] if len(sys.argv) > 1 else None
    results = {}
    for file_name, contract, addr in TARGETS:
        if only and only not in (contract, addr):
            continue
        results[f"{contract}@{addr}"] = verify(file_name, contract, addr)
    print(json.dumps(results, indent=2))
    ok = sum(1 for v in results.values() if v)
    print(f"verified {ok}/{len(results)}")
