"""Refill ForgeFaucet pool + realistic multi-wallet demo activity.

Honest scope: every wallet here is a project test wallet (buyer, seller,
arbiter, plus designer/agency demo wallets created for this run). This is
demo activity to show a living payment ecosystem, NOT outside users.
Signing local, broadcast via Simular Box shell (see chain.py).
Writes deployments/activity-2026-12-15.json with tx hashes.
"""
import json, os, sys, time
sys.path.insert(0, "scripts")
from chain import *
from eth_abi import encode, decode
from eth_account import Account

ETH = 10**18
ESCROW = "0x8919da4cc9236db3a95c2f6c49ae6d001b7aa8b1"
FAUCET = "0x2a6928a55187ae666e348fd60407465a1b3343cf"
suite = json.load(open("deployments/suite.json"))["contracts"]
ROUTER, FGE, WZK = suite["ForgeRouter"], suite["ForgeToken"], suite["WzkLTC"]
LAUNCHPAD, INVOICE = suite["ForgeLaunchpad"], suite["ForgeInvoice"]
RETAINER, CERT = suite["ForgeRetainer"], suite["ForgeCertificate"]

# --- fast broadcast: nonce/gas cached, receipt via explorer API (Box RPC
# receipt polling was ~2 min/tx). Broadcast still via Box shell.
import urllib.request
PROGRESS_FILE = "deployments/activity-progress.json"
progress = json.load(open(PROGRESS_FILE)) if os.path.exists(PROGRESS_FILE) else {"txs": {}, "ids": {}}
_gas_price = [None]
_nonces = {}
def fast_send(keyfile, to, value, data_bytes, gas=1_200_000):
    acct = account(keyfile)
    if _gas_price[0] is None:
        _gas_price[0] = int(rpc("eth_gasPrice", []), 16)
    if acct.address not in _nonces:
        _nonces[acct.address] = int(rpc("eth_getTransactionCount", [acct.address, "pending"]), 16)
    tx = {"nonce": _nonces[acct.address], "gasPrice": _gas_price[0], "gas": gas,
          "value": value, "data": data_bytes, "chainId": CHAIN_ID}
    if to:
        tx["to"] = to_checksum_address(to)
    signed = acct.sign_transaction(tx)
    txhash = rpc("eth_sendRawTransaction", ["0x" + signed.raw_transaction.hex()])
    _nonces[acct.address] += 1
    for _ in range(45):
        try:
            req = urllib.request.Request(
                f"https://explorer.testnet.liteforge.zeeve.net/api/v2/transactions/{txhash}",
                headers={"User-Agent": "curl/8.5.0"})
            d = json.load(urllib.request.urlopen(req, timeout=15))
            if d.get("status") == "ok":
                return txhash, {"status": "0x1"}
            if d.get("status") == "error":
                raise RuntimeError("tx reverted: " + txhash)
        except RuntimeError:
            raise
        except Exception:
            pass
        time.sleep(2)
    raise RuntimeError("no receipt: " + txhash)

def demo_key(name):
    path = os.path.expanduser(f"~/workspace/.secrets/{name}")
    if not os.path.exists(path):
        acct = Account.create()
        with open(path, "w") as f:
            f.write(acct.key.hex())
        os.chmod(path, 0o600)
    return path

DESIGNER_KEY = demo_key("forgepact-designer.key")   # freelancer demo wallet
AGENCY_KEY = demo_key("forgepact-agency.key")       # client demo wallet
BUYER, SELLER = account(BUYER_KEY).address, account(SELLER_KEY).address
DESIGNER, AGENCY = account(DESIGNER_KEY).address, account(AGENCY_KEY).address

txs, notes = dict(progress["txs"]), []
def data(sig, types, values):
    return selector(sig) + (encode(types, values) if types else b"")
def send_fn(key, to, value, sig, types, values, gas=1_200_000, label=None):
    if label and label in txs:
        print(label, "already done", txs[label], flush=True)
        return txs[label], {"status": "0x1"}
    tx, rcpt = fast_send(key, to, value, data(sig, types, values), gas=gas)
    if label:
        txs[label] = tx
        progress["txs"] = txs
        json.dump(progress, open(PROGRESS_FILE, "w"), indent=2)
        print(label, tx, flush=True)
    return tx, rcpt
def view(to, sig, types, values, ret_types):
    raw = call(to, data(sig, types, values))
    return decode(ret_types, bytes.fromhex(raw[2:]))
def zk(x):
    return x / ETH

now = int(time.time())
DL = now + 3600
print("wallets buyer", BUYER, "seller", SELLER)
print("designer", DESIGNER, "agency", AGENCY)
for name, addr in [("buyer", BUYER), ("seller", SELLER), ("designer", DESIGNER),
                   ("agency", AGENCY), ("pool", FAUCET)]:
    print(name, zk(balance(addr)), "zkLTC")

# --- 1. Refill faucet pool: seller 0.020 + buyer 0.005 -> pool 0.01 -> 0.035
# (seller keeps enough to fund the demo wallets + one agreement below)
pool_before = balance(FAUCET)
send_fn(SELLER_KEY, FAUCET, 20 * 10**15, "fundPool()", [], [], label="poolRefillSeller")
send_fn(BUYER_KEY, FAUCET, 5 * 10**15, "fundPool()", [], [], label="poolRefillBuyer")
pool_after = balance(FAUCET)
print(f"pool {zk(pool_before)} -> {zk(pool_after)} zkLTC")
notes.append(f"Pool refilled {zk(pool_before)} -> {zk(pool_after)} zkLTC "
             "(seller 0.020 + buyer 0.005). Still below one 0.1 streak bonus; "
             "official-faucet claims (0.05/24h/wallet, captcha) are the refill path.")

# --- 2. Fund demo wallets for gas + working capital
if "fundDesigner" not in txs and balance(DESIGNER) < 2 * 10**15:
    tx, _ = fast_send(SELLER_KEY, DESIGNER, 3 * 10**15, b"", gas=100_000)
    txs["fundDesigner"] = tx; progress["txs"] = txs
    json.dump(progress, open(PROGRESS_FILE, "w"), indent=2); print("fundDesigner", tx)
if "fundAgency" not in txs and balance(AGENCY) < 3 * 10**15:
    tx, _ = fast_send(SELLER_KEY, AGENCY, 7 * 10**15, b"", gas=100_000)
    txs["fundAgency"] = tx; progress["txs"] = txs
    json.dump(progress, open(PROGRESS_FILE, "w"), indent=2); print("fundAgency", tx)

def agreement(buyer_key, seller_addr, title, desc, milestones, label):
    """milestones: [(title, amount_wei, deadline_days, review_hours)] full flow
    create+fund; returns agreement id."""
    if label in progress["ids"]:
        aid = progress["ids"][label]
    else:
        aid = view(ESCROW, "agreementCount()", [], [], ["uint256"])[0]
        progress["ids"][label] = aid
        json.dump(progress, open(PROGRESS_FILE, "w"), indent=2)
    send_fn(buyer_key, ESCROW, 0,
            "createAgreement(address,string,string,string[],uint256[],uint64[],uint64[])",
            ["address", "string", "string", "string[]", "uint256[]", "uint64[]", "uint64[]"],
            [seller_addr, title, desc, [m[0] for m in milestones],
             [m[1] for m in milestones],
             [now + m[2] * 86400 for m in milestones],
             [m[3] * 3600 for m in milestones]],
            gas=1_500_000, label=label + "Create")
    total = sum(m[1] for m in milestones)
    send_fn(buyer_key, ESCROW, total, "fundAgreement(uint256)", ["uint256"], [aid],
            label=label + "Fund")
    return aid

def deliver(seller_key, aid, idx, note, label):
    send_fn(seller_key, ESCROW, 0, "markDelivered(uint256,uint256,string)",
            ["uint256", "uint256", "string"], [aid, idx, note], label=label)
def approve(buyer_key, aid, idx, label):
    send_fn(buyer_key, ESCROW, 0, "approveMilestone(uint256,uint256)",
            ["uint256", "uint256"], [aid, idx], label=label)
def withdraw(key, label, to=ESCROW):
    send_fn(key, to, 0, "withdraw()", [], [], label=label)

# --- 3. Agency -> Designer: brand identity, 2 milestones, completed in full
a1 = agreement(AGENCY_KEY, DESIGNER,
    "Brand identity for a noodle stall chain",
    "Logo refresh, menu board, and packaging stickers for three outlets.",
    [("Logo concepts + final mark", 10**15, 7, 72),
     ("Menu board + packaging files", 10**15, 14, 72)], "brandIdentity")
deliver(DESIGNER_KEY, a1, 0, "Final mark delivered: SVG + PNG + usage notes.", "brandIdentityDeliver1")
approve(AGENCY_KEY, a1, 0, "brandIdentityApprove1")
deliver(DESIGNER_KEY, a1, 1, "Menu board and sticker pack sent, print-ready PDFs.", "brandIdentityDeliver2")
approve(AGENCY_KEY, a1, 1, "brandIdentityApprove2")
withdraw(DESIGNER_KEY, "brandIdentityWithdraw")
send_fn(DESIGNER_KEY, CERT, 0, "mintCertificate(uint256)", ["uint256"], [a1],
        label="brandIdentityCertificate")

# --- 4. Seller -> Buyer (roles reversed): copywriting, completed
a2 = agreement(SELLER_KEY, BUYER,
    "Landing page copy for a coffee subscription",
    "Hero, pricing section, and FAQ copy for the subscription launch.",
    [("Full landing page copy", 10**15, 7, 72)], "copywriting")
deliver(BUYER_KEY, a2, 0, "Copy deck delivered: hero, pricing, FAQ, 2 headline variants.", "copywritingDeliver")
approve(SELLER_KEY, a2, 0, "copywritingApprove")
withdraw(BUYER_KEY, "copywritingWithdraw")

# --- 5. Buyer -> Designer: video editing, m1 released, m2 in review (active)
a3 = agreement(BUYER_KEY, DESIGNER,
    "Short-form video editing, 4 clips",
    "Cut, caption, and sound-design four product clips for social.",
    [("First 2 clips", 8 * 10**14, 7, 72),
     ("Final 2 clips + revisions", 8 * 10**14, 14, 72)], "videoEditing")
deliver(DESIGNER_KEY, a3, 0, "Clips 1-2 delivered with captions, 1080x1920.", "videoEditingDeliver1")
approve(BUYER_KEY, a3, 0, "videoEditingApprove1")
deliver(DESIGNER_KEY, a3, 1, "Clips 3-4 delivered, revision round included.", "videoEditingDeliver2")
notes.append(f"Agreement #{a3} left active: milestone 2 delivered, awaiting buyer review.")

# --- 6. Invoice: designer issues, agency pays into escrow, approved
inv_id = progress["ids"].get("invoice", view(INVOICE, "invoiceCount()", [], [], ["uint256"])[0])
progress["ids"]["invoice"] = inv_id; json.dump(progress, open(PROGRESS_FILE, "w"), indent=2)
send_fn(DESIGNER_KEY, INVOICE, 0, "createInvoice(string,string,uint256,uint64,uint64)",
        ["string", "string", "uint256", "uint64", "uint64"],
        ["Social media template pack", "12 editable templates + brand fonts guide.",
         10**15, now + 7 * 86400, 72 * 3600], label="invoiceCreate2")
send_fn(AGENCY_KEY, INVOICE, 10**15, "payInvoice(uint256)", ["uint256"], [inv_id],
        gas=1_500_000, label="invoicePay2")
inv = view(INVOICE, "getInvoice(uint256)", ["uint256"], [inv_id],
           ["(address,string,string,uint256,uint64,uint64,uint64,address,uint256,bool,bool)"])[0]
deliver(DESIGNER_KEY, inv[8], 0, "Template pack sent: source files + guide.", "invoiceDeliver2")
send_fn(AGENCY_KEY, INVOICE, 0, "approveInvoice(uint256)", ["uint256"], [inv_id],
        label="invoiceApprove2")
withdraw(DESIGNER_KEY, "invoiceWithdraw2")

# --- 7. Retainer: agency -> designer, claim first period
ret_id = progress["ids"].get("retainer", view(RETAINER, "retainerCount()", [], [], ["uint256"])[0])
progress["ids"]["retainer"] = ret_id; json.dump(progress, open(PROGRESS_FILE, "w"), indent=2)
send_fn(AGENCY_KEY, RETAINER, 10**15, "createRetainer(address,string,uint256,uint64,uint32)",
        ["address", "string", "uint256", "uint64", "uint32"],
        [DESIGNER, "Weekly design support retainer", 5 * 10**14, 60, 2],
        label="retainerCreate2")
print("waiting 65s for first retainer period...", flush=True)
time.sleep(65)
send_fn(DESIGNER_KEY, RETAINER, 0, "claim(uint256)", ["uint256"], [ret_id],
        label="retainerClaim2")
notes.append(f"Retainer #{ret_id}: period 1 claimed, period 2 still funded/active.")

# --- 8. DEX: designer swaps zkLTC -> FGE, adds LP; agency swaps to FGE
send_fn(DESIGNER_KEY, ROUTER, 5 * 10**14,
        "swapExactETHForTokens(uint256,address[],address,uint256)",
        ["uint256", "address[]", "address", "uint256"], [0, [WZK, FGE], DESIGNER, DL],
        label="designerSwapZkToFge")
fge_bal = view(FGE, "balanceOf(address)", ["address"], [DESIGNER], ["uint256"])[0]
print("designer FGE", zk(fge_bal))
if fge_bal > 0:
    send_fn(DESIGNER_KEY, FGE, 0, "approve(address,uint256)", ["address", "uint256"],
            [ROUTER, fge_bal], label="designerApproveRouter")
    send_fn(DESIGNER_KEY, ROUTER, 5 * 10**14,
            "addLiquidityETH(address,uint256,uint256,uint256,address,uint256)",
            ["address", "uint256", "uint256", "uint256", "address", "uint256"],
            [FGE, fge_bal // 2, 0, 0, DESIGNER, DL], gas=3_000_000,
            label="designerAddLiquidity")
send_fn(AGENCY_KEY, ROUTER, 5 * 10**14,
        "swapExactETHForTokens(uint256,address[],address,uint256)",
        ["uint256", "address[]", "address", "uint256"], [0, [WZK, FGE], AGENCY, DL],
        label="agencySwapZkToFge")

# --- 9. Launchpad: agency launches a studio token with seeded pool
send_fn(AGENCY_KEY, LAUNCHPAD, 10**15,
        "launchAndSeed(string,string,uint256,string,uint256)",
        ["string", "string", "uint256", "string", "uint256"],
        ["Studio Token", "STUDIO", 100_000 * ETH,
         "Testnet token by a demo design studio. No value, for trying the launchpad.",
         10_000 * ETH], gas=4_000_000, label="launchStudioToken")

# --- 10. Faucet check-ins (streak day 1 for both demo wallets; no claim,
#         so the refilled pool is not drained by our own demo)
for key, label in [(DESIGNER_KEY, "designerCheckIn"), (AGENCY_KEY, "agencyCheckIn")]:
    try:
        send_fn(key, FAUCET, 0, "checkIn()", [], [], label=label)
    except Exception as e:
        print(label, "skipped:", str(e)[:120])

# --- final numbers
count = view(ESCROW, "agreementCount()", [], [], ["uint256"])[0]
print("agreements total", count)
def explorer_balance(addr):
    req = urllib.request.Request(
        f"https://explorer.testnet.liteforge.zeeve.net/api/v2/addresses/{addr}",
        headers={"User-Agent": "curl/8.5.0"})
    return int(json.load(urllib.request.urlopen(req, timeout=15)).get("coin_balance") or 0)
final_balances = {}
for name, addr in [("buyer", BUYER), ("seller", SELLER), ("designer", DESIGNER),
                   ("agency", AGENCY), ("pool", FAUCET), ("escrow", ESCROW)]:
    final_balances[name] = zk(explorer_balance(addr))
    print(name, final_balances[name], "zkLTC")

out = {
    "date": "2026-12-15",
    "honestScope": "All wallets are project test/demo wallets, not outside users.",
    "wallets": {"buyer": BUYER, "seller": SELLER, "designer": DESIGNER, "agency": AGENCY},
    "poolBeforeZkLtc": zk(pool_before), "poolAfterZkLtc": zk(pool_after),
    "agreementsCreated": [a1, a2, a3], "invoiceId": inv_id, "retainerId": ret_id,
    "notes": notes, "txs": txs, "agreementsTotal": count, "finalBalancesZkLtc": final_balances,
}
with open("deployments/activity-2026-12-15.json", "w") as f:
    json.dump(out, f, indent=2)
print("wrote deployments/activity-2026-12-15.json")
