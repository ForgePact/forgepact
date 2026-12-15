"""Deploy ForgeFaucet, fund the pool honestly from the two project wallets,
and test claim + check-in end to end. Pool is small because testnet funds
are limited; it is refilled from the official faucet over time.
Run: python3 scripts/deploy_faucet.py
"""
import json, sys
sys.path.insert(0, "scripts")
from chain import *

ESCROW = json.load(open("deployments/liteforge.json"))["contract"]
BUYER = account(BUYER_KEY).address
SELLER = account(SELLER_KEY).address
M = 10**15

# 1. Seller withdraws released escrow (0.004 from the seeded agreement).
wd = words(call(ESCROW, selector("withdrawable(address)") + enc_addr(SELLER)))[0]
print("seller withdrawable:", wd / 1e18)
if wd > 0:
    tx, _ = send(SELLER_KEY, ESCROW, 0, selector("withdraw()"), gas=200_000)
    print("seller withdraw tx", tx)

# 2. Deploy ForgeFaucet.
bytecode = json.load(open("build-forgefaucet.json"))["bytecode"]
tx, rcpt = send(BUYER_KEY, None, 0, bytes.fromhex(bytecode[2:]), gas=2_000_000)
faucet = rcpt["contractAddress"]
print("ForgeFaucet deployed:", faucet, "tx", tx)
json.dump({"contract": faucet, "deployTx": tx, "chainId": 4441,
           "network": "LitVM LiteForge Testnet"},
          open("deployments/faucet.json", "w"), indent=2)

# 3. Fund pool: 0.006 from buyer + 0.006 from seller = 0.012 zkLTC.
for key, label in [(BUYER_KEY, "buyer"), (SELLER_KEY, "seller")]:
    tx, _ = send(key, faucet, 6 * M, selector("fundPool()"), gas=200_000)
    print(f"pool fund {label} 0.006 tx", tx)
print("pool:", words(call(faucet, selector("poolBalance()")))[0] / 1e18)

# 4. Test: seller claims 0.01, second claim reverts, check-in records.
tx, _ = send(SELLER_KEY, faucet, 0, selector("claimFaucet()"), gas=200_000)
print("seller claim 0.01 tx", tx)
try:
    rpc("eth_call", [{"from": SELLER, "to": faucet,
                      "data": "0x" + selector("claimFaucet()").hex()}, "latest"])
    print("FAIL second claim should revert")
except RuntimeError as e:
    print("PASS second claim within 24h reverts:", str(e)[:120])

tx, _ = send(SELLER_KEY, faucet, 0, selector("checkIn()"), gas=200_000)
print("seller check-in tx", tx)
try:
    rpc("eth_call", [{"from": SELLER, "to": faucet,
                      "data": "0x" + selector("checkIn()").hex()}, "latest"])
    print("FAIL second check-in should revert")
except RuntimeError as e:
    print("PASS second check-in same day reverts:", str(e)[:120])

tx, _ = send(BUYER_KEY, faucet, 0, selector("checkIn()"), gas=200_000)
print("buyer check-in tx", tx)

# 5. Recycle most of the test claim back so the pool can serve the next
#    visitor (documented refill, not hidden): seller returns 0.008.
tx, _ = send(SELLER_KEY, faucet, 8 * M, selector("fundPool()"), gas=200_000)
print("pool refill from test claim 0.008 tx", tx)
print("pool now:", words(call(faucet, selector("poolBalance()")))[0] / 1e18)
print("seller state:", words(call(faucet, selector("userState(address)") + enc_addr(SELLER))))
print("buyer balance:", balance(BUYER) / 1e18, "seller balance:", balance(SELLER) / 1e18)
