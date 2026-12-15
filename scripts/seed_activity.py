"""Seed realistic-looking testnet activity so the public dashboard reads like
real usage: three freelance agreements between the project wallet and the
test seller wallet, roles swapped on one. Still our own test wallets — this
is tidy demo activity, not outside users. Run: python3 scripts/seed_activity.py
"""
import json, sys, time
sys.path.insert(0, "scripts")
from chain import *

C = json.load(open("deployments/liteforge.json"))["contract"]
BUYER = account(BUYER_KEY).address
SELLER = account(SELLER_KEY).address
M = 10**15  # 0.001 zkLTC

def enc_array(items, enc):
    return enc_uint(len(items)) + b"".join(enc(i) for i in items)

def enc_string_array(items):
    heads, tails, offset = [], [], 32 * len(items)
    for s in items:
        t = enc_string(s)
        heads.append(enc_uint(offset)); tails.append(t); offset += len(t)
    return enc_uint(len(items)) + b"".join(heads) + b"".join(tails)

def create(buyer_key, seller, title, desc, titles, amounts, deadlines, reviews):
    parts = [enc_string(title), enc_string(desc), enc_string_array(titles),
             enc_array(amounts, enc_uint), enc_array(deadlines, enc_uint),
             enc_array(reviews, enc_uint)]
    heads, tails, offset = [enc_addr(seller)], [], 32 * 7
    for p in parts:
        heads.append(enc_uint(offset)); tails.append(p); offset += len(p)
    data = selector("createAgreement(address,string,string,string[],uint256[],uint64[],uint64[])") \
        + b"".join(heads) + b"".join(tails)
    tx, _ = send(buyer_key, C, 0, data, gas=1_500_000)
    aid = words(call(C, selector("agreementCount()")))[0] - 1
    print(f"agreement {aid} '{title}' create {tx}")
    tx, _ = send(buyer_key, C, sum(amounts),
                 selector("fundAgreement(uint256)") + enc_uint(aid), gas=300_000)
    print(f"  fund {sum(amounts)/1e18} zkLTC {tx}")
    return aid

def deliver(seller_key, aid, idx, note):
    data = selector("markDelivered(uint256,uint256,string)") + enc_uint(aid) \
        + enc_uint(idx) + enc_uint(96) + enc_string(note)
    tx, _ = send(seller_key, C, 0, data, gas=300_000)
    print(f"  deliver m{idx} {tx}")

def approve(buyer_key, aid, idx):
    tx, _ = send(buyer_key, C, 0,
                 selector("approveMilestone(uint256,uint256)") + enc_uint(aid) + enc_uint(idx),
                 gas=300_000)
    print(f"  approve m{idx} {tx}")

now = int(time.time())
D = 86400
H72 = 72 * 3600

# A: project wallet hires the test seller — landing page, first milestone
# delivered and approved, second still in progress.
a = create(BUYER_KEY, SELLER,
    "Landing page for a coffee roastery",
    "One-page site for a small-batch roastery: hero, subscription plans, "
    "wholesale inquiry form. Milestone 1 is the design, milestone 2 is the "
    "built page with the form wired to email.",
    ["Design mockups (desktop + mobile)", "Built page + inquiry form"],
    [4 * M, 3 * M], [now + 6 * D, now + 12 * D], [H72, H72])
deliver(SELLER_KEY, a, 0,
        "Mockups ready for review: desktop and mobile layouts, two hero "
        "directions, subscription section. Feedback welcome on the roast-level "
        "picker placement.")
approve(BUYER_KEY, a, 0)

# B: roles swapped — test wallet hires the project wallet for a bot setup,
# first milestone delivered and waiting inside its review period.
b = create(SELLER_KEY, BUYER,
    "Telegram community bot setup",
    "Welcome flow, anti-spam rules, and a weekly announcement scheduler for "
    "a 2,000-member community group. Milestone 1: bot live with welcome + "
    "rules. Milestone 2: scheduler and admin handover notes.",
    ["Bot live: welcome flow + anti-spam", "Scheduler + handover notes"],
    [3 * M, 2 * M], [now + 5 * D, now + 10 * D], [H72, H72])
deliver(BUYER_KEY, b, 0,
        "Bot is live in the group: welcome message with rules button, link "
        "filter for new members, flood control at 5 messages per 10 seconds. "
        "Please test joining from a fresh account.")

# C: funded and waiting on delivery — logo work, nothing delivered yet.
c = create(BUYER_KEY, SELLER,
    "Logo and brand kit for a bakery",
    "Primary logo, secondary mark, and a one-page brand sheet (colors, type, "
    "usage do/don'ts) for a neighborhood bakery rebrand. Milestone 1: three "
    "directions. Milestone 2: final files in SVG/PNG plus the brand sheet.",
    ["Three logo directions", "Final files + brand sheet"],
    [25 * M // 10, 25 * M // 10], [now + 7 * D, now + 14 * D], [H72, H72])

stats = words(call(C, selector("stats()")))
print("stats agreements/active/volume/released/refunded/milestones:", stats)
print("escrowed:", words(call(C, selector("totalEscrowed()")))[0] / 1e18)
