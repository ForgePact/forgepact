"""ForgePact live testnet test suite (LiteForge, chain 4441).

Exercises the full milestone lifecycle with two real wallets and checks
that illegal transitions revert. Run: python3 test/e2e_test.py
"""
import json, sys, time
sys.path.insert(0, "scripts")
from chain import *

ETH = 10**18
C = json.load(open("deployments/liteforge.json"))["contract"]
BUYER = account(BUYER_KEY).address
SELLER = account(SELLER_KEY).address
passed = failed = 0
txs = {}

def check(name, cond):
    global passed, failed
    if cond:
        passed += 1; print("PASS", name)
    else:
        failed += 1; print("FAIL", name)

def expect_revert(name, sender, data, value=0):
    try:
        obj = {"from": sender, "to": C, "data": "0x" + data.hex()}
        if value: obj["value"] = hex(value)
        rpc("eth_call", [obj, "latest"])
        check(name + " (should revert)", False)
    except RuntimeError:
        check(name + " reverts", True)

def enc_array(items, enc):
    return enc_uint(len(items)) + b"".join(enc(i) for i in items)

def enc_string_array(items):
    heads, tails, offset = [], [], 32 * len(items)
    for s in items:
        t = enc_string(s)
        heads.append(enc_uint(offset)); tails.append(t); offset += len(t)
    return enc_uint(len(items)) + b"".join(heads) + b"".join(tails)

def create(seller, title, desc, titles, amounts, deadlines, reviews):
    parts = [enc_string(title), enc_string(desc), enc_string_array(titles),
             enc_array(amounts, enc_uint), enc_array(deadlines, enc_uint),
             enc_array(reviews, enc_uint)]
    head_size = 32 * 7
    heads, tails, offset = [enc_addr(seller)], [], head_size
    for p in parts:
        heads.append(enc_uint(offset)); tails.append(p); offset += len(p)
    data = selector("createAgreement(address,string,string,string[],uint256[],uint64[],uint64[])") \
        + b"".join(heads) + b"".join(tails)
    tx, _ = send(BUYER_KEY, C, 0, data, gas=1_500_000)
    count = words(call(C, selector("agreementCount()")))[0]
    return count - 1, tx

def milestone_state(aid, idx):
    # getMilestone returns (string,uint256,uint64,uint64,uint64,uint8,string)
    out = call(C, selector("getMilestone(uint256,uint256)") + enc_uint(aid) + enc_uint(idx))
    return words(out)[5]

def agreement_status(aid):
    out = call(C, selector("getAgreement(uint256)") + enc_uint(aid))
    return words(out)[6]

def withdrawable(addr):
    return words(call(C, selector("withdrawable(address)") + enc_addr(addr)))[0]

now = int(time.time())

# --- Agreement A: approve path + claim-after-review path -----------------
aid, tx = create(SELLER, "Landing page redesign",
                 "Two milestones: design, then build.",
                 ["Design mockups", "Build and deploy"],
                 [int(0.004 * ETH), int(0.003 * ETH)],
                 [now + 2 * 86400, now + 4 * 86400], [90, 90])
txs["createA"] = tx
print("agreement A id", aid)
check("A created unfunded", agreement_status(aid) == 0)

expect_revert("fund wrong amount", BUYER,
              selector("fundAgreement(uint256)") + enc_uint(aid), int(0.001 * ETH))
expect_revert("seller cannot fund", SELLER,
              selector("fundAgreement(uint256)") + enc_uint(aid), int(0.007 * ETH))

tx, _ = send(BUYER_KEY, C, int(0.007 * ETH),
             selector("fundAgreement(uint256)") + enc_uint(aid), gas=300_000)
txs["fundA"] = tx
check("A active after funding", agreement_status(aid) == 1)

expect_revert("buyer cannot mark delivered", BUYER,
              selector("markDelivered(uint256,uint256,string)") + enc_uint(aid) + enc_uint(0) + enc_uint(96) + enc_string("x"))
expect_revert("approve before delivery", BUYER,
              selector("approveMilestone(uint256,uint256)") + enc_uint(aid) + enc_uint(0))
expect_revert("refund before deadline", BUYER,
              selector("refundMilestone(uint256,uint256)") + enc_uint(aid) + enc_uint(0))
expect_revert("claim before delivery", SELLER,
              selector("claimMilestone(uint256,uint256)") + enc_uint(aid) + enc_uint(0))

note = "Mockups: https://example.com/design-v1"
data = selector("markDelivered(uint256,uint256,string)") + enc_uint(aid) + enc_uint(0) + enc_uint(96) + enc_string(note)
tx, _ = send(SELLER_KEY, C, 0, data, gas=300_000)
txs["deliverA0"] = tx
check("A0 delivered", milestone_state(aid, 0) == 1)
expect_revert("seller cannot approve own work", SELLER,
              selector("approveMilestone(uint256,uint256)") + enc_uint(aid) + enc_uint(0))
expect_revert("buyer cannot refund delivered milestone", BUYER,
              selector("refundMilestone(uint256,uint256)") + enc_uint(aid) + enc_uint(0))

tx, _ = send(BUYER_KEY, C, 0, selector("approveMilestone(uint256,uint256)") + enc_uint(aid) + enc_uint(0), gas=300_000)
txs["approveA0"] = tx
check("A0 released", milestone_state(aid, 0) == 2)
check("seller credited 0.004", withdrawable(SELLER) == int(0.004 * ETH))

bal_before = balance(SELLER)
tx, _ = send(SELLER_KEY, C, 0, selector("withdraw()"), gas=300_000)
txs["withdrawSeller"] = tx
check("seller withdrew", withdrawable(SELLER) == 0 and balance(SELLER) > bal_before)

note = "Live build: https://example.com/preview"
data = selector("markDelivered(uint256,uint256,string)") + enc_uint(aid) + enc_uint(1) + enc_uint(96) + enc_string(note)
tx, _ = send(SELLER_KEY, C, 0, data, gas=300_000)
txs["deliverA1"] = tx
expect_revert("claim during review period", SELLER,
              selector("claimMilestone(uint256,uint256)") + enc_uint(aid) + enc_uint(1))
print("waiting 100s for review period...")
time.sleep(100)
tx, _ = send(SELLER_KEY, C, 0, selector("claimMilestone(uint256,uint256)") + enc_uint(aid) + enc_uint(1), gas=300_000)
txs["claimA1"] = tx
check("A1 claimed after review", milestone_state(aid, 1) == 2)
check("seller credited 0.003", withdrawable(SELLER) == int(0.003 * ETH))
check("A completed", agreement_status(aid) == 2)
tx, _ = send(SELLER_KEY, C, 0, selector("withdraw()"), gas=300_000)
txs["withdrawSeller2"] = tx

# --- Agreement B: refund after missed deadline ---------------------------
now = int(time.time())
bid, tx = create(SELLER, "Logo pack", "One milestone, tight deadline.",
                 ["Final logo files"], [int(0.002 * ETH)], [now + 75], [3600])
txs["createB"] = tx
tx, _ = send(BUYER_KEY, C, int(0.002 * ETH),
             selector("fundAgreement(uint256)") + enc_uint(bid), gas=300_000)
txs["fundB"] = tx
expect_revert("refund before deadline (B)", BUYER,
              selector("refundMilestone(uint256,uint256)") + enc_uint(bid) + enc_uint(0))
print("waiting 85s for deadline...")
time.sleep(85)
tx, _ = send(BUYER_KEY, C, 0, selector("refundMilestone(uint256,uint256)") + enc_uint(bid) + enc_uint(0), gas=300_000)
txs["refundB"] = tx
check("B refunded", milestone_state(bid, 0) == 3)
check("buyer credited 0.002", withdrawable(BUYER) == int(0.002 * ETH))
check("B closed", agreement_status(bid) == 3)
tx, _ = send(BUYER_KEY, C, 0, selector("withdraw()"), gas=300_000)
txs["withdrawBuyer"] = tx

# --- Agreement C: cancel before funding ----------------------------------
cid, tx = create(SELLER, "Cancelled draft", "Never funded.",
                 ["Draft"], [int(0.001 * ETH)], [int(time.time()) + 86400], [3600])
txs["createC"] = tx
tx, _ = send(BUYER_KEY, C, 0, selector("cancelAgreement(uint256)") + enc_uint(cid), gas=300_000)
txs["cancelC"] = tx
check("C cancelled", agreement_status(cid) == 4)
expect_revert("fund cancelled agreement", BUYER,
              selector("fundAgreement(uint256)") + enc_uint(cid), int(0.001 * ETH))

# --- Invalid inputs --------------------------------------------------------
expect_revert("create with zero seller", BUYER,
              selector("createAgreement(address,string,string,string[],uint256[],uint64[],uint64[])") + enc_addr("0x" + "00" * 20) + enc_uint(224) + enc_uint(288) + enc_uint(352) + enc_uint(448) + enc_uint(512) + enc_uint(576)
              + enc_string("T") + enc_string("D") + enc_string_array(["M"])
              + enc_array([1000], enc_uint) + enc_array([int(time.time()) + 86400], enc_uint)
              + enc_array([3600], enc_uint))

stats = words(call(C, selector("stats()")))
print("stats agreements/active/volume/released/refunded/completed:", stats)
check("volume 0.009", stats[2] == 9_000_000_000_000_000)
check("released 0.007", stats[3] == int(0.007 * ETH))
check("refunded 0.002", stats[4] == int(0.002 * ETH))
check("completed milestones 2", stats[5] == 2)
check("escrowed now 0", words(call(C, selector("totalEscrowed()")))[0] == 0)

print(json.dumps(txs, indent=2))
print(f"RESULT: {passed} passed, {failed} failed")
json.dump({"passed": passed, "failed": failed, "txs": txs},
          open("deployments/test-results.json", "w"), indent=2)
sys.exit(1 if failed else 0)
