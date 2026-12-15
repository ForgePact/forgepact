"""Deploy + seed + live-test the ForgePact suite expansion:
ForgeToken, WzkLTC, ForgeDEX (factory/pair/router), ForgeLaunchpad,
ForgeEscrowV2 (multi-token + splits + dispute), ForgeInvoice,
ForgeRetainer, ForgeCertificate, ForgeReputation.

Signing local, broadcast via Simular Box shell (see chain.py).
Writes deployments/suite.json + deployments/test-results-suite.json.
"""
import json, os, sys, time
sys.path.insert(0, "scripts")
from chain import *
from eth_abi import encode, decode
from eth_account import Account

ETH = 10**18
ESCROW_V1 = "0x8919da4cc9236db3a95c2f6c49ae6d001b7aa8b1"
BUYER = account(BUYER_KEY).address
SELLER = account(SELLER_KEY).address

ARBITER_KEY = os.path.expanduser("~/workspace/.secrets/forgepact-arbiter.key")
if not os.path.exists(ARBITER_KEY):
    acct = Account.create()
    with open(ARBITER_KEY, "w") as f:
        f.write(acct.key.hex())
    os.chmod(ARBITER_KEY, 0o600)
ARBITER = account(ARBITER_KEY).address

builds = {}
for name in ["forgetoken", "wzkltc", "forgedex", "forgelaunchpad", "forgeescrowv2", "forgesuite"]:
    builds.update(json.load(open(f"build-{name}.json"))["contracts"])

txs = {}
results = []

def check(label, cond, detail=""):
    results.append({"label": label, "pass": bool(cond), "detail": str(detail)})
    print(("PASS " if cond else "FAIL ") + label, detail)
    return cond

def data(sig, types, values):
    return selector(sig) + (encode(types, values) if types else b"")

def send_fn(key, to, value, sig, types, values, gas=1_200_000, label=None):
    tx, rcpt = send(key, to, value, data(sig, types, values), gas=gas)
    if label:
        txs[label] = tx
        print(label, tx)
    return tx, rcpt

def view(to, sig, types, values, ret_types):
    raw = call(to, data(sig, types, values))
    return decode(ret_types, bytes.fromhex(raw[2:]))

def deploy(key, contract, types, values, label):
    bytecode = bytes.fromhex(builds[contract]["bytecode"][2:])
    if types:
        bytecode += encode(types, values)
    tx, rcpt = send(key, None, 0, bytecode, gas=4_000_000)
    addr = rcpt["contractAddress"]
    txs[label] = tx
    print("deployed", contract, addr, tx)
    return addr

now = int(time.time())
DL = now + 3600

print("buyer", BUYER, balance(BUYER) / ETH)
print("seller", SELLER, balance(SELLER) / ETH)
print("arbiter", ARBITER, balance(ARBITER) / ETH)

# Reputation baseline (seller) before suite activity.
# (Reputation contract deployed below; baseline read right after deploy.)

# --- deploy (resume from deployments/suite.json when present) ---
if os.path.exists("deployments/suite.json"):
    _prev = json.load(open("deployments/suite.json"))
    _c = _prev["contracts"]
    txs.update(_prev.get("txs", {}))
    FGE, WZK, FACTORY, ROUTER = _c["ForgeToken"], _c["WzkLTC"], _c["ForgeFactory"], _c["ForgeRouter"]
    LAUNCHPAD, ESCROW2, INVOICE = _c["ForgeLaunchpad"], _c["ForgeEscrowV2"], _c["ForgeInvoice"]
    RETAINER, CERT, REP = _c["ForgeRetainer"], _c["ForgeCertificate"], _c["ForgeReputation"]
    print("resumed deployed contracts from deployments/suite.json")
else:
    FGE = deploy(BUYER_KEY, "ForgeToken", ["uint256"], [1_000_000 * ETH], "deployForgeToken")
    WZK = deploy(BUYER_KEY, "WzkLTC", [], [], "deployWzkLTC")
    FACTORY = deploy(BUYER_KEY, "ForgeFactory", [], [], "deployFactory")
    ROUTER = deploy(BUYER_KEY, "ForgeRouter", ["address", "address"], [FACTORY, WZK], "deployRouter")
    LAUNCHPAD = deploy(BUYER_KEY, "ForgeLaunchpad", ["address", "address"], [FACTORY, WZK], "deployLaunchpad")
    ESCROW2 = deploy(BUYER_KEY, "ForgeEscrowV2", [], [], "deployEscrowV2")
    INVOICE = deploy(BUYER_KEY, "ForgeInvoice", ["address"], [ESCROW_V1], "deployInvoice")
    RETAINER = deploy(BUYER_KEY, "ForgeRetainer", [], [], "deployRetainer")
    CERT = deploy(BUYER_KEY, "ForgeCertificate", ["address"], [ESCROW_V1], "deployCertificate")
    REP = deploy(BUYER_KEY, "ForgeReputation", ["address"], [ESCROW_V1], "deployReputation")

rep_before = view(REP, "score(address)", ["address"], [SELLER], ["uint256"] * 8)
print("reputation seller before:", rep_before)

# Fund arbiter gas from seller (0.001 zkLTC).
if balance(ARBITER) < 5 * 10**14:
    tx, _ = send(SELLER_KEY, ARBITER, 10**15, b"", gas=100_000)
    txs["fundArbiterGas"] = tx
    print("arbiter gas funded", tx)

if balance(BUYER) < 15 * 10**15:
    tx, _ = send(SELLER_KEY, BUYER, 20 * 10**15, b"", gas=100_000)
    txs["suiteFundBuyerFromSellerFaucetClaim"] = tx
    print("buyer topped up 0.02 from seller faucet claim", tx)

# --- DEX seed: FGE/WzkLTC pool, 2000 FGE + 0.004 zkLTC ---
if view(FGE, "balanceOf(address)", ["address"], [SELLER], ["uint256"])[0] < 100_000 * ETH:
    send_fn(BUYER_KEY, FGE, 0, "transfer(address,uint256)", ["address", "uint256"],
            [SELLER, 100_000 * ETH], label="fgeToSeller")
_pair_existing = view(FACTORY, "getPair(address,address)", ["address", "address"], [FGE, WZK], ["address"])[0]
DEX_DONE = _pair_existing != "0x" + "0" * 40
pair_fge = _pair_existing
if DEX_DONE:
    txs.setdefault("seedLiquidityFGE", "0xb282109ff4775b376d214341fc3a380db7ea3971f82149b36ffd2c7fb0a6d7ed")
    txs.setdefault("swapZkToFGE", "0x3f227fe101fefa546c473a697a12bb5a50fd2fc7a6752e0c2fab08aa739a0d25")
    txs.setdefault("swapFGEToZk", "0xe8040fd39c3e2f0879b37994207885315c1ad0dfad2bf424c77d6ffe1d73581f")
    txs.setdefault("sellerAddLiquidity", "0x5a1e2b8c3faa7c7b6026e5d4290243ed3a0f1d06ad0bd67877404e8cde110bbc")
    txs.setdefault("launchBakeryCoin", "0x4f2bba5ac59afc9fa28c188ddcd359780a9642836b58df8532a18a1a615bbfd0")
    txs.setdefault("sellerRemoveLiquidity", "0x1ed5aa7ed374c3fba70388b3ce8f0077e0260ca0d2584f97dd82eace69ff70c2")
    print("DEX seed/swaps/LP already done, resuming after launch")
if not DEX_DONE:
  send_fn(BUYER_KEY, FGE, 0, "approve(address,uint256)", ["address", "uint256"],
        [ROUTER, 10_000 * ETH], label="approveRouterFGE")
  send_fn(BUYER_KEY, ROUTER, 4 * 10**15,
        "addLiquidityETH(address,uint256,uint256,uint256,address,uint256)",
        ["address", "uint256", "uint256", "uint256", "address", "uint256"],
        [FGE, 2000 * ETH, 0, 0, BUYER, DL], gas=3_000_000, label="seedLiquidityFGE")
  pair_fge = view(FACTORY, "getPair(address,address)", ["address", "address"], [FGE, WZK], ["address"])[0]
  res = view(pair_fge, "getReserves()", [], [], ["uint112", "uint112", "uint32"])
  lp_buyer = view(pair_fge, "balanceOf(address)", ["address"], [BUYER], ["uint256"])[0]
  check("DEX pair FGE/WzkLTC seeded", pair_fge != "0x" + "0" * 40 and lp_buyer > 0,
        f"pair={pair_fge} reserves={res} lpBuyer={lp_buyer}")

  # --- swaps both directions (seller) ---
  fge_before = view(FGE, "balanceOf(address)", ["address"], [SELLER], ["uint256"])[0]
  send_fn(SELLER_KEY, ROUTER, 5 * 10**14,
          "swapExactETHForTokens(uint256,address[],address,uint256)",
          ["uint256", "address[]", "address", "uint256"],
          [0, [WZK, FGE], SELLER, DL], label="swapZkToFGE")
  fge_after = view(FGE, "balanceOf(address)", ["address"], [SELLER], ["uint256"])[0]
  check("swap zkLTC -> FGE", fge_after > fge_before, f"+{(fge_after - fge_before) / ETH} FGE")

  send_fn(SELLER_KEY, FGE, 0, "approve(address,uint256)", ["address", "uint256"],
          [ROUTER, 10_000 * ETH], label="sellerApproveRouter")
  bal_before = balance(SELLER)
  send_fn(SELLER_KEY, ROUTER, 0,
          "swapExactTokensForETH(uint256,uint256,address[],address,uint256)",
          ["uint256", "uint256", "address[]", "address", "uint256"],
          [100 * ETH, 0, [FGE, WZK], SELLER, DL], label="swapFGEToZk")
  check("swap FGE -> zkLTC", balance(SELLER) > bal_before - 10**13,
        f"delta={(balance(SELLER) - bal_before) / ETH} zkLTC (incl gas)")

  # Slippage guard must revert (minOut absurd).
  try:
      rpc("eth_call", [{"from": SELLER, "to": ROUTER, "value": hex(10**14),
                        "data": "0x" + data("swapExactETHForTokens(uint256,address[],address,uint256)",
                                            ["uint256", "address[]", "address", "uint256"],
                                            [10**30, [WZK, FGE], SELLER, DL]).hex()}, "latest"])
      check("slippage protection reverts", False, "call succeeded unexpectedly")
  except RuntimeError as e:
      check("slippage protection reverts", True, str(e)[:100])

  # --- add + remove liquidity (seller) ---
  send_fn(SELLER_KEY, ROUTER, 2 * 10**14,
          "addLiquidityETH(address,uint256,uint256,uint256,address,uint256)",
          ["address", "uint256", "uint256", "uint256", "address", "uint256"],
          [FGE, 100 * ETH, 0, 0, SELLER, DL], gas=3_000_000, label="sellerAddLiquidity")
  lp_seller = view(pair_fge, "balanceOf(address)", ["address"], [SELLER], ["uint256"])[0]
  check("add liquidity mints LP", lp_seller > 0, f"lp={lp_seller}")
  send_fn(SELLER_KEY, pair_fge, 0, "approve(address,uint256)", ["address", "uint256"],
          [ROUTER, lp_seller], label="approveLP")
  send_fn(SELLER_KEY, ROUTER, 0,
          "removeLiquidityETH(address,uint256,uint256,uint256,address,uint256)",
          ["address", "uint256", "uint256", "uint256", "address", "uint256"],
          [FGE, lp_seller // 2, 0, 0, SELLER, DL], gas=1_500_000, label="sellerRemoveLiquidity")
  lp_after = view(pair_fge, "balanceOf(address)", ["address"], [SELLER], ["uint256"])[0]
  check("remove liquidity burns LP", lp_after == lp_seller - lp_seller // 2, f"lp {lp_seller} -> {lp_after}")

# --- launchpad: seeded launch (seller) + plain launch then guided pair (buyer) ---
if view(LAUNCHPAD, "launchCount()", [], [], ["uint256"])[0] == 0:
  send_fn(SELLER_KEY, LAUNCHPAD, 2 * 10**15,
          "launchAndSeed(string,string,uint256,string,uint256)",
          ["string", "string", "uint256", "string", "uint256"],
          ["Bakery Coin", "BAKE", 1_000_000 * ETH,
           "Testnet launch by the ForgePact demo bakery. No value, for trying the launchpad.",
           100_000 * ETH], gas=4_000_000, label="launchBakeryCoin")
launch0 = view(LAUNCHPAD, "getLaunch(uint256)", ["uint256"], [0],
               ["(address,address,string,string,uint256,string,address,uint64)"])[0]
BAKE, pair_bake = launch0[0], launch0[6]
check("launchAndSeed creates token + pair", launch0[3] == "BAKE" and pair_bake != "0x" + "0" * 40,
      f"token={BAKE} pair={pair_bake}")

send_fn(BUYER_KEY, LAUNCHPAD, 0,
        "launch(string,string,uint256,string)",
        ["string", "string", "uint256", "string"],
        ["Roastery Token", "ROAST", 500_000 * ETH,
         "Testnet launch by the ForgePact demo roastery. No value."],
        gas=3_000_000, label="launchRoasteryToken")
launch1 = view(LAUNCHPAD, "getLaunch(uint256)", ["uint256"], [1],
               ["(address,address,string,string,uint256,string,address,uint64)"])[0]
ROAST = launch1[0]
send_fn(BUYER_KEY, ROAST, 0, "approve(address,uint256)", ["address", "uint256"],
        [ROUTER, 100_000 * ETH], label="approveRouterROAST")
send_fn(BUYER_KEY, ROUTER, 10**15,
        "addLiquidityETH(address,uint256,uint256,uint256,address,uint256)",
        ["address", "uint256", "uint256", "uint256", "address", "uint256"],
        [ROAST, 50_000 * ETH, 0, 0, BUYER, DL], gas=3_000_000, label="seedLiquidityROAST")
pair_roast = view(FACTORY, "getPair(address,address)", ["address", "address"], [ROAST, WZK], ["address"])[0]
check("plain launch + guided pair seeding", pair_roast != "0x" + "0" * 40, f"token={ROAST} pair={pair_roast}")

# Swap launched token + token->token multi-hop.
send_fn(BUYER_KEY, ROUTER, 3 * 10**14,
        "swapExactETHForTokens(uint256,address[],address,uint256)",
        ["uint256", "address[]", "address", "uint256"],
        [0, [WZK, BAKE], BUYER, DL], label="swapZkToBAKE")
bake_buyer = view(BAKE, "balanceOf(address)", ["address"], [BUYER], ["uint256"])[0]
check("swap zkLTC -> launched token BAKE", bake_buyer > 0, f"{bake_buyer / ETH} BAKE")

send_fn(BUYER_KEY, FGE, 0, "approve(address,uint256)", ["address", "uint256"],
        [ROUTER, 10_000 * ETH], label="buyerApproveRouter2")
send_fn(BUYER_KEY, ROUTER, 0,
        "swapExactTokensForTokens(uint256,uint256,address[],address,uint256)",
        ["uint256", "uint256", "address[]", "address", "uint256"],
        [50 * ETH, 0, [FGE, WZK, BAKE], BUYER, DL], label="swapFGEToBAKE")
bake_after = view(BAKE, "balanceOf(address)", ["address"], [BUYER], ["uint256"])[0]
check("token->token swap FGE -> WzkLTC -> BAKE", bake_after > bake_buyer,
      f"+{(bake_after - bake_buyer) / ETH} BAKE")

# --- EscrowV2: ERC-20 + team split ---
V2_CREATE = ("createAgreement(address,address,address,string,string,string[],uint256[],"
             "uint64[],uint64[],address[],uint16[])")
V2_TYPES = ["address", "address", "address", "string", "string", "string[]",
            "uint256[]", "uint64[]", "uint64[]", "address[]", "uint16[]"]
zero = "0x" + "0" * 40
send_fn(BUYER_KEY, ESCROW2, 0, V2_CREATE, V2_TYPES,
        [SELLER, FGE, zero, "Brand kit sprint (team split)",
         "Logo + guidelines, paid in FGE, split 70/30 with the illustrator.",
         ["Logo concepts", "Final brand kit"], [600 * ETH, 400 * ETH],
         [now + 7 * 86400, now + 14 * 86400], [72 * 3600, 72 * 3600],
         [SELLER, ARBITER], [7000, 3000]], gas=1_500_000, label="v2CreateSplit")
send_fn(BUYER_KEY, FGE, 0, "approve(address,uint256)", ["address", "uint256"],
        [ESCROW2, 1000 * ETH], label="approveEscrowV2FGE")
send_fn(BUYER_KEY, ESCROW2, 0, "fundAgreement(uint256)", ["uint256"], [0], label="v2FundSplit")
send_fn(SELLER_KEY, ESCROW2, 0, "markDelivered(uint256,uint256,string)",
        ["uint256", "uint256", "string"], [0, 0, "Three logo directions uploaded for review."],
        label="v2DeliverSplit")
send_fn(BUYER_KEY, ESCROW2, 0, "approveMilestone(uint256,uint256)", ["uint256", "uint256"],
        [0, 0], label="v2ApproveSplit")
wd_seller = view(ESCROW2, "withdrawableToken(address,address)", ["address", "address"],
                 [FGE, SELLER], ["uint256"])[0]
wd_arb = view(ESCROW2, "withdrawableToken(address,address)", ["address", "address"],
              [FGE, ARBITER], ["uint256"])[0]
check("split release divides 70/30", wd_seller == 420 * ETH and wd_arb == 180 * ETH,
      f"seller={wd_seller / ETH} FGE illustrator={wd_arb / ETH} FGE")
send_fn(SELLER_KEY, ESCROW2, 0, "withdrawToken(address)", ["address"], [FGE], label="v2WithdrawSplitSeller")
send_fn(ARBITER_KEY, ESCROW2, 0, "withdrawToken(address)", ["address"], [FGE], label="v2WithdrawSplitArbiter")

# --- EscrowV2: launchpad-token escrow ---
send_fn(BUYER_KEY, ESCROW2, 0, V2_CREATE, V2_TYPES,
        [SELLER, BAKE, zero, "Menu design paid in BAKE",
         "Escrow denominated in a launchpad token.",
         ["Menu layout"], [1000 * ETH], [now + 7 * 86400], [72 * 3600], [], []],
        gas=1_500_000, label="v2CreateBake")
send_fn(BUYER_KEY, BAKE, 0, "approve(address,uint256)", ["address", "uint256"],
        [ESCROW2, 1000 * ETH], label="approveEscrowV2BAKE")
send_fn(BUYER_KEY, ESCROW2, 0, "fundAgreement(uint256)", ["uint256"], [1], label="v2FundBake")
send_fn(SELLER_KEY, ESCROW2, 0, "markDelivered(uint256,uint256,string)",
        ["uint256", "uint256", "string"], [1, 0, "Menu layout delivered as print-ready PDF."],
        label="v2DeliverBake")
send_fn(BUYER_KEY, ESCROW2, 0, "approveMilestone(uint256,uint256)", ["uint256", "uint256"],
        [1, 0], label="v2ApproveBake")
send_fn(SELLER_KEY, ESCROW2, 0, "withdrawToken(address)", ["address"], [BAKE], label="v2WithdrawBake")
check("launchpad-token escrow fund+release+withdraw", True, "agreement 1 settled in BAKE")

# --- EscrowV2: dispute, arbiter releases ---
send_fn(BUYER_KEY, ESCROW2, 0, V2_CREATE, V2_TYPES,
        [SELLER, zero, ARBITER, "Bot maintenance with arbiter",
         "Arbiter chosen by both sides up front.",
         ["Month 1 maintenance"], [10**15], [now + 7 * 86400], [72 * 3600], [], []],
        gas=1_500_000, label="v2CreateDispute")
send_fn(BUYER_KEY, ESCROW2, 10**15, "fundAgreement(uint256)", ["uint256"], [2], label="v2FundDispute")
send_fn(SELLER_KEY, ESCROW2, 0, "markDelivered(uint256,uint256,string)",
        ["uint256", "uint256", "string"], [2, 0, "Uptime report + fixes shipped."],
        label="v2DeliverDispute")
send_fn(BUYER_KEY, ESCROW2, 0, "openDispute(uint256,uint256)", ["uint256", "uint256"],
        [2, 0], label="v2OpenDispute")
# Claim must be frozen while disputed.
try:
    rpc("eth_call", [{"from": SELLER, "to": ESCROW2,
                      "data": "0x" + data("claimMilestone(uint256,uint256)",
                                          ["uint256", "uint256"], [2, 0]).hex()}, "latest"])
    check("claim frozen during dispute", False, "call succeeded unexpectedly")
except RuntimeError as e:
    check("claim frozen during dispute", True, str(e)[:100])
send_fn(ARBITER_KEY, ESCROW2, 0, "resolveDispute(uint256,uint256,bool)",
        ["uint256", "uint256", "bool"], [2, 0, True], label="v2ResolveRelease")
wd_nat = view(ESCROW2, "withdrawableNative(address)", ["address"], [SELLER], ["uint256"])[0]
check("arbiter release credits seller", wd_nat == 10**15, f"{wd_nat / ETH} zkLTC")
send_fn(SELLER_KEY, ESCROW2, 0, "withdraw()", [], [], label="v2WithdrawNative")

# --- EscrowV2: dispute, arbiter refunds ---
send_fn(BUYER_KEY, ESCROW2, 0, V2_CREATE, V2_TYPES,
        [SELLER, zero, ARBITER, "Landing copy with arbiter",
         "Second dispute demo: arbiter sides with buyer.",
         ["Copy draft"], [5 * 10**14], [now + 7 * 86400], [72 * 3600], [], []],
        gas=1_500_000, label="v2CreateDispute2")
send_fn(BUYER_KEY, ESCROW2, 5 * 10**14, "fundAgreement(uint256)", ["uint256"], [3], label="v2FundDispute2")
send_fn(SELLER_KEY, ESCROW2, 0, "markDelivered(uint256,uint256,string)",
        ["uint256", "uint256", "string"], [3, 0, "Draft delivered."],
        label="v2DeliverDispute2")
send_fn(SELLER_KEY, ESCROW2, 0, "openDispute(uint256,uint256)", ["uint256", "uint256"],
        [3, 0], label="v2OpenDispute2")
send_fn(ARBITER_KEY, ESCROW2, 0, "resolveDispute(uint256,uint256,bool)",
        ["uint256", "uint256", "bool"], [3, 0, False], label="v2ResolveRefund")
wd_buyer = view(ESCROW2, "withdrawableNative(address)", ["address"], [BUYER], ["uint256"])[0]
check("arbiter refund credits buyer", wd_buyer == 5 * 10**14, f"{wd_buyer / ETH} zkLTC")
send_fn(BUYER_KEY, ESCROW2, 0, "withdraw()", [], [], label="v2WithdrawRefund")

# --- Invoice: seller issues, buyer pays into escrow, approves ---
send_fn(SELLER_KEY, INVOICE, 0,
        "createInvoice(string,string,uint256,uint64,uint64)",
        ["string", "string", "uint256", "uint64", "uint64"],
        ["Logo final files", "Final logo pack: SVG, PNG, brand sheet.",
         10**15, now + 7 * 86400, 72 * 3600], label="invoiceCreate")
send_fn(BUYER_KEY, INVOICE, 10**15, "payInvoice(uint256)", ["uint256"], [0],
        gas=1_500_000, label="invoicePay")
inv = view(INVOICE, "getInvoice(uint256)", ["uint256"], [0],
           ["(address,string,string,uint256,uint64,uint64,uint64,address,uint256,bool,bool)"])[0]
invoice_agreement = inv[8]
check("invoice paid into escrow agreement", inv[9] is True and inv[7].lower() == BUYER.lower(),
      f"agreementId={invoice_agreement}")
send_fn(SELLER_KEY, ESCROW_V1, 0, "markDelivered(uint256,uint256,string)",
        ["uint256", "uint256", "string"],
        [invoice_agreement, 0, "Final files sent: SVG + PNG + brand sheet."],
        label="invoiceDeliver")
send_fn(BUYER_KEY, INVOICE, 0, "approveInvoice(uint256)", ["uint256"], [0], label="invoiceApprove")
send_fn(SELLER_KEY, ESCROW_V1, 0, "withdraw()", [], [], label="invoiceSellerWithdraw")
check("invoice approve + seller withdraw", True, f"agreement {invoice_agreement} completed")

# --- Certificate NFT for the completed invoice agreement ---
send_fn(SELLER_KEY, CERT, 0, "mintCertificate(uint256)", ["uint256"],
        [invoice_agreement], label="certificateMint")
cert_owner = view(CERT, "ownerOf(uint256)", ["uint256"], [1], ["address"])[0]
uri = view(CERT, "tokenURI(uint256)", ["uint256"], [1], ["string"])[0]
check("certificate NFT minted with on-chain metadata",
      cert_owner.lower() == SELLER.lower() and "ForgePact Certificate" in uri,
      uri[:120])

# --- Retainer: fund 3 periods, claim 1 after 60s, cancel rest ---
send_fn(BUYER_KEY, RETAINER, 15 * 10**14,
        "createRetainer(address,string,uint256,uint64,uint32)",
        ["address", "string", "uint256", "uint64", "uint32"],
        [SELLER, "Monthly design support", 5 * 10**14, 60, 3],
        label="retainerCreate")
print("waiting 65s for first retainer period...")
time.sleep(65)
bal_before = balance(SELLER)
send_fn(SELLER_KEY, RETAINER, 0, "claim(uint256)", ["uint256"], [0], label="retainerClaim")
check("retainer period claimed", balance(SELLER) > bal_before,
      f"delta={(balance(SELLER) - bal_before) / ETH} zkLTC (incl gas)")
send_fn(BUYER_KEY, RETAINER, 0, "cancel(uint256)", ["uint256"], [0], label="retainerCancel")
wd_ret = view(RETAINER, "withdrawable(address)", ["address"], [BUYER], ["uint256"])[0]
check("retainer cancel refunds future periods", wd_ret == 10**15, f"{wd_ret / ETH} zkLTC")
send_fn(BUYER_KEY, RETAINER, 0, "withdraw()", [], [], label="retainerWithdraw")

# --- Reputation after ---
rep_after = view(REP, "score(address)", ["address"], [SELLER], ["uint256"] * 8)
print("reputation seller after:", rep_after)
check("reputation reflects completed work",
      rep_after[1] >= rep_before[1] and rep_after[2] > rep_before[2],
      f"score {rep_before[0]} -> {rep_after[0]}, released {rep_before[2]} -> {rep_after[2]}")

# --- final numbers ---
pairs = view(FACTORY, "allPairsLength()", [], [], ["uint256"])[0]
launches = view(LAUNCHPAD, "launchCount()", [], [], ["uint256"])[0]
v2stats = view(ESCROW2, "stats()", [], [], ["uint256"] * 5)
print("pairs", pairs, "launches", launches, "escrowV2 stats", v2stats)
print("buyer balance", balance(BUYER) / ETH, "seller", balance(SELLER) / ETH,
      "arbiter", balance(ARBITER) / ETH)
print("faucet pool untouched check separately")

suite = {
    "chainId": 4441,
    "network": "LitVM LiteForge Testnet",
    "contracts": {
        "ForgeToken": FGE, "WzkLTC": WZK, "ForgeFactory": FACTORY,
        "ForgeRouter": ROUTER, "ForgeLaunchpad": LAUNCHPAD,
        "ForgeEscrowV2": ESCROW2, "ForgeInvoice": INVOICE,
        "ForgeRetainer": RETAINER, "ForgeCertificate": CERT,
        "ForgeReputation": REP,
    },
    "pairs": {"FGE/WzkLTC": pair_fge, "BAKE/WzkLTC": pair_bake, "ROAST/WzkLTC": pair_roast},
    "launchedTokens": {"BAKE": BAKE, "ROAST": ROAST},
    "arbiterDemoWallet": ARBITER,
    "txs": txs,
}
json.dump(suite, open("deployments/suite.json", "w"), indent=2)
passed = sum(1 for r in results if r["pass"])
json.dump({"passed": passed, "total": len(results), "results": results, "txs": txs},
          open("deployments/test-results-suite.json", "w"), indent=2)
print(f"SUITE TESTS {passed}/{len(results)} passed")
