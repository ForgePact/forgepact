import json, sys
sys.path.insert(0, "scripts")
from chain import *

ETH = 10**18
build = json.load(open("build.json"))
txhash, rcpt = send(BUYER_KEY, None, 0, bytes.fromhex(build["bytecode"][2:]), gas=3_000_000)
vault = rcpt["contractAddress"]
print("CONTRACT:", vault)
print("deploy tx:", txhash, "gasUsed", int(rcpt["gasUsed"], 16))

code = rpc("eth_getCode", [vault, "latest"])
print("code bytes on chain:", (len(code) - 2) // 2)
print("stats:", words(call(vault, selector("stats()"))))

seller = account(SELLER_KEY).address
tx, _ = send(BUYER_KEY, seller, int(0.004 * ETH), b"", gas=21_000)
print("seller gas funding tx:", tx)
print("buyer balance:", balance(account(BUYER_KEY).address) / ETH)
print("seller balance:", balance(seller) / ETH)

json.dump({"contract": vault, "deployTx": txhash, "chainId": 4441,
           "network": "LitVM LiteForge Testnet"},
          open("deployments/liteforge.json", "w"), indent=2)
