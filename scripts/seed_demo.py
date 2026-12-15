import json, sys, time
sys.path.insert(0, "scripts")
from chain import *

ETH = 10**18
C = json.load(open("deployments/liteforge.json"))["contract"]
SELLER = account(SELLER_KEY).address

def enc_array(items, enc):
    return enc_uint(len(items)) + b"".join(enc(i) for i in items)

def enc_string_array(items):
    heads, tails, offset = [], [], 32 * len(items)
    for s in items:
        t = enc_string(s)
        heads.append(enc_uint(offset)); tails.append(t); offset += len(t)
    return enc_uint(len(items)) + b"".join(heads) + b"".join(tails)

now = int(time.time())
title = "Brand identity sprint"
desc = ("Logo suite and brand guidelines for a coffee roastery launch. "
        "Milestone 1: three logo directions with rationale. "
        "Milestone 2: final files, color and type system, usage guide.")
titles = ["Logo directions", "Final brand kit"]
amounts = [int(0.006 * ETH), int(0.004 * ETH)]
deadlines = [now + 5 * 86400, now + 10 * 86400]
reviews = [72 * 3600, 72 * 3600]

parts = [enc_string(title), enc_string(desc), enc_string_array(titles),
         enc_array(amounts, enc_uint), enc_array(deadlines, enc_uint),
         enc_array(reviews, enc_uint)]
heads, tails, offset = [enc_addr(SELLER)], [], 32 * 7
for p in parts:
    heads.append(enc_uint(offset)); tails.append(p); offset += len(p)
data = selector("createAgreement(address,string,string,string[],uint256[],uint64[],uint64[])") \
    + b"".join(heads) + b"".join(tails)
tx, _ = send(BUYER_KEY, C, 0, data, gas=1_500_000)
aid = words(call(C, selector("agreementCount()")))[0] - 1
print("agreement", aid, "create tx", tx)
tx, _ = send(BUYER_KEY, C, sum(amounts),
             selector("fundAgreement(uint256)") + enc_uint(aid), gas=300_000)
print("fund tx", tx)
note = "Three directions ready: https://example.com/brand-directions"
data = selector("markDelivered(uint256,uint256,string)") + enc_uint(aid) + enc_uint(0) \
    + enc_uint(96) + enc_string(note)
tx, _ = send(SELLER_KEY, C, 0, data, gas=300_000)
print("deliver tx", tx)
print("stats", words(call(C, selector("stats()"))))
