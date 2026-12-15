# LAPORAN FINAL RINCI FORGEPACT — analisis keseluruhan sebelum submit

Dibuat 15 Desember 2026 malam (±20:54 WIB), atas permintaan user:
"Berikan dulu rincian data nya mau gw analisis keseluruhan termasuk codingan
pokoknya semua nya sangat rinci."

Laporan ini **berdiri sendiri dan mutakhir per malam ini**. Laporan sebelumnya
(`LAPORAN-RINCIAN.md`, 808 baris, bagian 1–11) adalah catatan prosesnya;
file ini adalah potret finalnya. Semua angka, alamat, dan potongan kode di
sini diambil persis dari file proyek dan/atau dicek ulang malam ini.
Private key, seed phrase, dan token claim hosting **tidak** ditampilkan.

**Status satu kalimat:** ForgePact sudah jadi suite lengkap yang live di
LitVM LiteForge testnet (chain 4441) — escrow milestone sebagai produk utama,
dikelilingi DEX swap+LP, launchpad, escrow lanjutan, invoice, retainer,
reputasi, sertifikat NFT, faucet + daily check-in, login Gmail/embedded
wallet, edit profile — semua kontrak source-nya terverifikasi di explorer,
semua modul teruji dengan transaksi asli, web publik hidup di URL interim.
Yang belum: repo GitHub publik + GitHub Pages, Telegram, akun X resmi,
Google/X Client ID, backend kode email, dan submit ForgePact ke Testnet Hub.
Belum ada pengguna luar; semua aktivitas on-chain masih wallet sendiri.

URL publik terakhir: https://equal-purple-aduf1.ship.place/
(hosting anonim ship.page, **kedaluwarsa 22 Desember 2026** kecuali di-claim;
dicek malam ini: HTTP 200.)

---

## 1. RINGKASAN PRODUK, NARASI, POSISI DI EKOSISTEM

### 1.1 Apa itu ForgePact

ForgePact adalah **escrow milestone untuk kerja freelance** yang diselesaikan
dalam zkLTC di LitVM LiteForge testnet, dengan suite pendukung di sekelilingnya.

Narasi intinya (persis seperti di README dan landing):

> Kebuntuan klasik freelance — klien mau hasil dulu, freelancer mau dibayar
> dulu — ada karena dua pihak tidak bisa memverifikasi pihak lain akan
> menepati janji. ForgePact menghapus kebuntuan itu: buyer mengunci
> pembayaran penuh di smart contract, seller menyerahkan hasil tahap demi
> tahap, dan tiap milestone yang di-approve merilis potongannya otomatis.
> Klien yang diam tidak bisa menyandera hasil yang sudah diserahkan (seller
> claim sendiri setelah review period), dan seller yang tidak pernah
> menyerahkan hasil tidak bisa menyimpan uangnya (buyer refund setelah
> deadline).

Tagline: *"Work agreements where the money is already locked in."*
Arti nama: **Forge** (menempa — nyambung ke nama testnet LiteForge) +
**Pact** (perjanjian). Perjanjian kerja yang "ditempa" permanen di
blockchain: sekali dana terkunci, syarat tidak bisa diubah sepihak.

- **Target user:** freelancer, klien, developer independen, agensi kecil,
  bisnis kecil yang membayar pekerjaan bertahap.
- **Kenapa LitVM:** Litecoin mengamankan nilai dengan proof of work sejak
  2011 (langka, terdesentralisasi, "perak" untuk emasnya Bitcoin). LitVM
  membuat hard money itu bisa diprogram sebagai zkLTC di lingkungan EVM
  (Arbitrum Orbit/Nitro), fee cukup murah untuk meng-escrow satu milestone
  kecil sekalipun. ForgePact dibangun untuk dunia itu.
- **Suite di sekeliling escrow** (semua nyata, bukan mock): DEX AMM swap +
  LP token, token launchpad, escrow ERC-20 + split tim + dispute arbiter,
  invoice link bayar, retainer berulang, reputasi on-chain, sertifikat NFT
  bukti selesai, faucet zkLTC + daily check-in streak, login Gmail dengan
  embedded wallet + backup seed phrase, edit profile + connect X/Gmail.
  Escrow tetap produk utama di tampilan; fitur lain di menu garis tiga.

### 1.2 Posisi vs ekosistem LitVM (data 15 Des 2026)

Direktori ekosistem LitVM berisi **±95 aplikasi**. Pola namanya tiga:

1. **Awalan Lit- (paling banyak, paling generik):** LitVMSwap, LiteSwap,
   LitPump, LitStake, LitCash, LitAudit, LitGames, LitDeX, LitiumDEX,
   Lithium, Litoshi, LitShares, LitZap, LitRoute, LitAgent.
2. **Kata Forge (sudah dipakai orang):** Forge Anvil (launchpad bonding
   curve), The FORGE (game kartu). Catatan: ForgePact berdekatan bunyi
   dengan Forge Anvil, tapi beda produk dan beda nama lengkap.
3. **Nama brand berdiri sendiri (paling profesional):** Bulion, Flipit,
   Addax, Balary, WolfDex, Ayni, Athes, TachyonFi, Magnetar, MidasPredict,
   Lester Labs, Dappit, StampVM, Chainstreak, Vein, Novyn, Olympus, Falken.

Isi hub kebanyakan DEX (LiteSwap, WolfDex, LitVMSwap, LitiumDEX, Balary,
Addax), launchpad (LitPump, 0xPump, Bulion, Flipit, Forge Anvil, OnmiFun),
prediction market, gaming, lending (Lithium, Ayni), payments streaming/
merchant (LitStreams, LitVMPay, LitZap, Lunaria). **Tidak ada milestone
escrow freelance lain** yang fokus kerja bertahap + claim/refund otomatis —
itu celah ForgePact. Nama "ForgePact" dicek 15 Des: tidak ada proyek
bernama itu di ekosistem LitVM; di internet nama itu hanya dipakai hal
tidak berhubungan (mod game Hero Siege di GitHub, istilah Warhammer 40k).
Alternatif nama sempat dibahas (SilverPact, Hallmark, Covenant, Sterling,
Surety, Crucible, dll) — **keputusan user 15 Des 16:45 WIB: tetap ForgePact.**

### 1.3 Sejarah singkat hari ini (15 Des 2026)

1. Pagi: user mengirim link LitVM LiteForge Testnet Hub, memerintahkan
   eksekusi. Dibangun proyek pertama **SapaDulu** (buku tamu on-chain +
   saweran), terdeploy, dan **sudah terlanjur disubmit** ke hub (bagian 8).
2. Siang: user menolak SapaDulu sebagai terlalu sederhana ("jangan asal
   bikin"), memberi directive produk lengkap bernama **ForgePact**.
3. Siang–sore: escrow inti dibangun, terdeploy, teruji live 29/30.
4. Sore: perbaikan pra-submit (verify source, URL publik, data demo rapi,
   faucet + check-in, polish reviewer, konfirmasi sebelum fund).
5. Sore: ekspansi suite (DEX/LP, launchpad, invoice, reputasi, split,
   retainer, dispute, NFT, multi-token) + docs-entry + menu garis tiga +
   X social. Tes suite 21/21.
6. Malam: login Gmail + embedded wallet + seed backup + edit profile +
   connect X/Gmail + antarmuka login X kode email. Tes auth 20/20.
7. Malam ini: laporan final ini. Submit ForgePact **belum** dilakukan.

---

## 2. PETA ARSITEKTUR KESELURUHAN

### 2.1 Semua kontrak live (chain 4441, semua source terverifikasi)

Compiler untuk semua: **solc v0.8.26+commit.8a97fa7a, optimizer 200 runs,
viaIR, EVM Shanghai, lisensi MIT** — persis setting deployment, dan bytecode
hasil compile lokal identik byte per byte dengan on-chain (untuk escrow inti
+ faucet dibuktikan eksplisit; suite diverifikasi 15/15 termasuk pair +
token launch).

| # | Kontrak | Alamat | Peran |
|---|---|---|---|
| 1 | ForgePact (escrow inti) | 0x8919da4cc9236db3a95c2f6c49ae6d001b7aa8b1 | Escrow milestone zkLTC native, produk utama |
| 2 | ForgeFaucet | 0x2a6928a55187ae666e348fd60407465a1b3343cf | Faucet 0,01/24 jam + check-in streak bonus 0,1 |
| 3 | ForgeFactory | 0xc8ba16f396f4811071d5c9803012175acfe46235 | Pabrik pair DEX |
| 4 | ForgeRouter | 0x98e754ed606a34012bbe4d1647eb02de44e5c882 | Swap + likuiditas untuk user |
| 5 | ForgePair (per pair) | lihat di bawah | AMM x*y=k + LP token FLP |
| 6 | WzkLTC | 0x281f2511e38f70b08e784264e4cf65373f87de7b | Wrapped zkLTC (ERC-20) untuk pair |
| 7 | ForgeToken (FGE) | 0x52f3808b21729f85659ecc8024ebd1790078a52b | Token contoh resmi proyek |
| 8 | ForgeLaunchpad | 0x600aa9efe8897acebcb3b9967ca0c093f6368c53 | Launch token + seed pair |
| 9 | ForgeEscrowV2 | 0x42aa2cc1520d2fd1e135b5190287b439f5f0205c | Escrow ERC-20/native + split + arbiter dispute |
| 10 | ForgeInvoice | 0xa5d224ed7888a266aafc271422fd17097a4eb32a | Invoice link bayar → escrow inti |
| 11 | ForgeRetainer | 0x08924511ae6bc1ff7b3a63314dc56d0accb9c32e | Pembayaran berulang per periode |
| 12 | ForgeCertificate | 0x2ae5f120ef0472354ac411799edb05c37eb84f29 | NFT FPCT bukti agreement selesai |
| 13 | ForgeReputation | 0xf9ca6cb6c9184df83d775af1d475df1578d6f242 | Skor reputasi baca-saja dari escrow inti |

Pair DEX yang hidup (3):
- FGE/WzkLTC: 0xcc983a81fc6fb0c48c27093d151f10395e3eb5b4
- BAKE/WzkLTC: 0xf8eeb8deb0d250ff21fe1a1a04eecfd83cc52d40
- ROAST/WzkLTC: 0x022fc3b878e7a1a87478ccd6b2f2c3d23424b42f

Token launch contoh (2, berlabel testnet):
- Bakery Coin (BAKE): 0x4112988fc5518ac0aaaf0b427b3bbad2eb2ae271
- Roastery Token (ROAST): 0x42a13b6e04ce9b351798346c9108c8d051cf7b06

Link verified contract (pola sama untuk semua alamat di atas):
https://explorer.testnet.liteforge.zeeve.net/address/0x8919da4cc9236db3a95c2f6c49ae6d001b7aa8b1?tab=contract
https://explorer.testnet.liteforge.zeeve.net/address/0x2a6928a55187ae666e348fd60407465a1b3343cf?tab=contract
https://explorer.testnet.liteforge.zeeve.net/address/0x98e754ed606a34012bbe4d1647eb02de44e5c882?tab=contract
Dicek ulang malam ini via API explorer: escrow inti `is_verified: true`,
saldo kontrak 0,03 zkLTC; faucet `is_verified: true`, pool 0,01 zkLTC;
EscrowV2 `is_verified: true`.

ABI semua kontrak dipublikasikan di `deployments/*.abi.json` (14 file:
ForgePact, ForgeFaucet, ForgeFactory, ForgePair, ForgeRouter, WzkLTC,
ForgeToken, ForgeLaunchpad, ForgeLaunchToken, ForgeEscrowV2, ForgeInvoice,
ForgeRetainer, ForgeCertificate, ForgeReputation).

### 2.2 Hubungan antar kontrak

```mermaid
flowchart TD
  User[User: MetaMask/Rabby atau embedded wallet] --> Web[Web ForgePact - statis, tanpa backend]
  Web -->|RPC publik LiteForge| Escrow[ForgePact escrow inti]
  Web --> Faucet[ForgeFaucet]
  Web --> Router[ForgeRouter]
  Web --> Launchpad[ForgeLaunchpad]
  Web --> V2[ForgeEscrowV2]
  Web --> Invoice[ForgeInvoice]
  Web --> Retainer[ForgeRetainer]
  Web --> Cert[ForgeCertificate NFT]
  Web --> Rep[ForgeReputation]
  Invoice -->|payInvoice membuat + fund agreement| Escrow
  Cert -->|baca status agreement| Escrow
  Rep -->|baca agreement + milestone| Escrow
  Router --> Factory[ForgeFactory]
  Factory --> Pair[ForgePair AMM + LP FLP]
  Router --> Pair
  Router --> W[WzkLTC]
  Launchpad -->|launchAndSeed: buat token + pair + seed| Factory
  Launchpad --> Pair
  Pair --- FGE[ForgeToken FGE / token launch]
  Pair --- W
  V2 ---|token ERC-20 apa pun, termasuk FGE/BAKE| FGE
```

Prinsip arsitektur yang menentukan:
- **Kontrak escrow inti tidak pernah diubah** sejak deploy pertama (sudah
  verified + berisi aktivitas). Fitur lanjutan (split, arbiter, ERC-20)
  hidup di kontrak pendamping EscrowV2, bukan dengan mengutak-atik inti.
- **Invoice, sertifikat, reputasi menempel ke escrow inti** lewat interface
  `IForgePact` (baca/tulis terbatas), jadi satu sumber kebenaran agreement.
- **Tidak ada backend, database, indexer, atau API key.** Browser bicara
  langsung ke RPC publik `https://rpc.testnet.liteforge.zeeve.net/`.
  Konsekuensi: profil user lokal, login X kode email butuh backend (bagian 5).
- **Tidak ada owner/admin di kontrak escrow** (inti maupun V2). Faucet pool
  adalah dana proyek yang diisi siapa pun lewat `fundPool()`/`receive()`;
  tidak ada fungsi owner mengambil dana user di kontrak mana pun.
- Wallet proyek (buyer/deployer): 0x5297Af048276Be6Fd2C212D20cFE49904f3CC95B.
  Wallet seller tes: 0xf830e0Ef08E202F5f60a0cD6E866a3B0D5c2fc51.
  Private key hanya di `~/workspace/.secrets/` (chmod 600), tidak di repo.


---

## 3. PER KONTRAK — FUNGSI, ATURAN DANA, KEAMANAN, KODE KUNCI

Total kode kontrak: **2.089 baris** di 8 file Solidity
(ForgePact 388, ForgeFaucet 165, ForgeDEX 419, ForgeLaunchpad 179,
ForgeEscrowV2 371, ForgeSuite 444, ForgeToken 54, WzkLTC 69).
Semua ditulis mandiri tanpa OpenZeppelin; reentrancy guard manual `_lock`,
pola checks-effects-interactions, pull payment di semua escrow.

### 3.1 ForgePact — escrow inti (`contracts/ForgePact.sol`, 388 baris)

Alamat 0x8919da4cc9236db3a95c2f6c49ae6d001b7aa8b1, deploy tx
0xee5ccdb21e8480f70482669687c62de7d6661a77b2b427fdcdd96b0cc49a4442.

Prinsip uang/izin:
1. **Tidak ada owner, admin, pause, upgrade.** Deployer tidak punya kuasa
   apa pun atas dana escrow. Permanen; mengubahnya = deploy kontrak baru.
2. **Pull payment:** rilis/refund dikreditkan ke `withdrawable[alamat]`,
   ditarik sendiri via `withdraw()`. Penerima yang menolak transfer tidak
   bisa memblokir orang lain.
3. **Funding harus persis total** — tanpa partial, tanpa kelebihan.
4. **Uang hanya masuk lewat `fundAgreement`** — transfer biasa di-revert.
5. **Reentrancy guard** di `withdraw()`, saldo dinolkan sebelum transfer.
6. **Tidak ada fee platform.** Kontrak tidak memotong apa pun.

State machine:
- Milestone: `Pending → Delivered → Released`, atau `Pending → Refunded`.
  Tidak ada jalan `Delivered → Refunded` (hasil terserah tidak bisa
  di-clawback).
- Agreement: `Created → Active → Completed` (semua milestone dibayar) /
  `→ Closed` (selesai, minimal satu refund) / `Created → Cancelled`
  (sebelum funding saja).

Fungsi tulis:

| Fungsi | Siapa | Syarat | Efek | Event |
|---|---|---|---|---|
| `createAgreement(seller,title,description,milestoneTitles[],amounts[],deadlines[],reviewPeriods[])` | siapa saja (jadi buyer) | seller bukan nol/bukan diri sendiri; judul 1–120 char; deskripsi ≤1000; 1–20 milestone; judul milestone 1–120; amount >0; deadline masa depan; review 60 dtk–90 hari; array sama panjang | Agreement `Created`, total = Σ amount | `AgreementCreated` |
| `fundAgreement(id)` payable | buyer | status `Created`; `msg.value` persis total | `Active`; volume/aktif naik | `AgreementFunded` |
| `cancelAgreement(id)` | buyer | masih `Created` | `Cancelled` | `AgreementCancelled` |
| `markDelivered(id,index,note)` | seller | `Active`; milestone `Pending`; note ≤500 char | `Delivered`, `deliveredAt`=sekarang | `MilestoneDelivered` |
| `approveMilestone(id,index)` | buyer | milestone `Delivered` | `Released`; kredit `withdrawable[seller]` | `MilestoneApproved` |
| `claimMilestone(id,index)` | seller | `Delivered`; sekarang ≥ deliveredAt+reviewPeriod | sama seperti approve | `MilestoneClaimed` |
| `refundMilestone(id,index)` | buyer | `Active`; milestone `Pending`; sekarang > deadline | `Refunded`; kredit `withdrawable[buyer]` | `MilestoneRefunded` |
| `withdraw()` | pemilik saldo | saldo >0; nonReentrant | saldo dinolkan, zkLTC dikirim | `Withdrawal` |

Fungsi baca: `agreementCount()`, `getAgreement(id)`, `getMilestone(id,index)`,
`getMilestones(id)` (array paralel untuk UI), `getUserAgreements(user)`,
`stats()` (agreement, aktif, volume, released, refunded, milestone selesai),
`totalEscrowed()` (= volume − released − refunded), `withdrawable(address)`.
Konstanta: `MAX_MILESTONES=20`, `MIN_REVIEW_PERIOD=60` detik (ramah demo
testnet), `MAX_REVIEW_PERIOD=90 days`.

Kode kunci (persis dari file):

```solidity
function fundAgreement(uint256 id) external payable {
    Agreement storage a = _get(id);
    require(msg.sender == a.buyer, "only buyer can fund");
    require(a.status == AgreementStatus.Created, "not awaiting funding");
    require(msg.value == a.totalAmount, "fund exact total");
    a.status = AgreementStatus.Active;
    totalVolume += msg.value;
    activeAgreements += 1;
    emit AgreementFunded(id, msg.sender, msg.value);
}
```

```solidity
function claimMilestone(uint256 id, uint256 index) external {
    Agreement storage a = _get(id);
    require(msg.sender == a.seller, "only seller can claim");
    Milestone storage m = _milestone(a, index);
    require(m.state == MilestoneState.Delivered, "milestone not delivered");
    require(block.timestamp >= uint256(m.deliveredAt) + m.reviewPeriod, "review period not over");
    _release(a, id, index, m);
    emit MilestoneClaimed(id, index, m.amount);
}

function refundMilestone(uint256 id, uint256 index) external {
    Agreement storage a = _get(id);
    require(msg.sender == a.buyer, "only buyer can refund");
    require(a.status == AgreementStatus.Active, "agreement not active");
    Milestone storage m = _milestone(a, index);
    require(m.state == MilestoneState.Pending, "milestone already delivered or settled");
    require(block.timestamp > m.deadline, "deadline not passed");
    m.state = MilestoneState.Refunded;
    withdrawable[a.buyer] += m.amount;
    totalRefunded += m.amount;
    emit MilestoneRefunded(id, index, m.amount);
    _settleCheck(a);
}
```

```solidity
function withdraw() external nonReentrant returns (uint256 amount) {
    amount = withdrawable[msg.sender];
    require(amount > 0, "nothing to withdraw");
    withdrawable[msg.sender] = 0;
    (bool ok, ) = msg.sender.call{value: amount}("");
    require(ok, "transfer failed");
    emit Withdrawal(msg.sender, amount);
}

/// @notice No plain transfers: money only enters through fundAgreement,
///         so accounting can never drift.
receive() external payable {
    revert("use fundAgreement()");
}
```

Limitasi sengaja: tidak ada arbitrase di inti (ada di V2); delivery adalah
klaim seller, bukan bukti kualitas (buyer menilai selama review); deadline
mekanis (deliver setelah deadline masih bisa di-refund bila buyer bertindak
sebelum seller mark delivered); agreement tidak bisa diedit/diganti pihak
setelah dibuat; kehilangan key = peran tidak bisa dialihkan; belum diaudit.

### 3.2 ForgeFaucet — faucet + check-in (`contracts/ForgeFaucet.sol`, 165 baris)

Alamat 0x2a6928a55187ae666e348fd60407465a1b3343cf, deploy tx
0x572cbc67a11667aaf29a35cba41539c5254ea7163f97dcb645330a1216976fbe.
Detail mekanisme di bagian 6. Fungsi: `claimFaucet()`, `checkIn()`,
`claimStreakBonus()`, `fundPool()` payable, `poolBalance()`,
`userState(who)`, `receive()` (refill). Event: `FaucetClaimed`,
`CheckedIn`, `StreakBonusClaimed`, `PoolFunded`. Konstanta:
`FAUCET_AMOUNT=0.01 ether`, `FAUCET_COOLDOWN=24 hours`,
`STREAK_BONUS=0.1 ether`, `STREAK_TARGET=7`, `CHECKIN_UNLOCK=20 hours`,
`CHECKIN_WINDOW=48 hours`, `POINTS_PER_CHECKIN=10`. Semua pembayaran
nonReentrant, state ditulis sebelum transfer. Tidak ada fungsi owner
menarik pool — pool hanya keluar lewat claim/bonus sesuai aturan.

### 3.3 ForgeDEX — Factory + Pair + Router (`contracts/ForgeDEX.sol`, 419 baris)

AMM constant-product gaya Uniswap V2, ditulis mandiri:
- **ForgePair:** ERC-20 LP token "ForgePact LP" (FLP, 18 desimal) + reserves
  uint112 + `mint(to)`, `burn(to)`, `swap(amount0Out,amount1Out,to)`,
  `sync()`, `getReserves()`, `initialize(token0,token1)` (hanya factory).
  `MINIMUM_LIQUIDITY=1000` dikunci permanen di mint pertama (anti serangan
  inflasi share). Fee swap **0,3%** masuk ke pool untuk LP.
- **ForgeFactory:** `createPair(tokenA,tokenB)` (urut token, tolak duplikat/
  alamat nol), `getPair`, `allPairs`, event `PairCreated`. Tanpa feeTo/
  owner — tidak ada potongan protokol.
- **ForgeRouter:** `addLiquidity`, `addLiquidityETH` (native zkLTC via
  WzkLTC), `removeLiquidity`, `removeLiquidityETH`,
  `swapExactTokensForTokens`, `swapExactETHForTokens`,
  `swapExactTokensForETH`, `getAmountsOut`, `quote`, `getAmountOut`.
  Semua dengan `amountOutMin`/slippage + `deadline` (`ensure` modifier).

Kode kunci — invariant k dengan fee 0,3% (persis dari file):

```solidity
function swap(uint256 amount0Out, uint256 amount1Out, address to) external nonReentrant {
    require(amount0Out > 0 || amount1Out > 0, "insufficient output");
    (uint112 _reserve0, uint112 _reserve1, ) = getReserves();
    require(amount0Out < _reserve0 && amount1Out < _reserve1, "insufficient liquidity");
    require(to != token0 && to != token1, "invalid recipient");
    if (amount0Out > 0) _safeTransfer(token0, to, amount0Out);
    if (amount1Out > 0) _safeTransfer(token1, to, amount1Out);
    uint256 balance0 = IERC20DEX(token0).balanceOf(address(this));
    uint256 balance1 = IERC20DEX(token1).balanceOf(address(this));
    uint256 amount0In = balance0 > _reserve0 - amount0Out ? balance0 - (_reserve0 - amount0Out) : 0;
    uint256 amount1In = balance1 > _reserve1 - amount1Out ? balance1 - (_reserve1 - amount1Out) : 0;
    require(amount0In > 0 || amount1In > 0, "insufficient input");
    uint256 balance0Adjusted = balance0 * 1000 - amount0In * 3;
    uint256 balance1Adjusted = balance1 * 1000 - amount1In * 3;
    require(
        balance0Adjusted * balance1Adjusted >= uint256(_reserve0) * _reserve1 * (1000 ** 2),
        "k invariant violated"
    );
    _update(balance0, balance1);
    emit Swap(msg.sender, amount0In, amount1In, amount0Out, amount1Out, to);
}
```

```solidity
function getAmountOut(uint256 amountIn, uint256 reserveIn, uint256 reserveOut) public pure returns (uint256 amountOut) {
    require(amountIn > 0, "insufficient input");
    require(reserveIn > 0 && reserveOut > 0, "insufficient liquidity");
    uint256 amountInWithFee = amountIn * 997;
    amountOut = (amountInWithFee * reserveOut) / (reserveIn * 1000 + amountInWithFee);
}
```

Limitasi: tanpa TWAP oracle, tanpa flash swap callback, tanpa fee protokol;
likuiditas awal kecil (seed total 0,007 zkLTC) sehingga price impact besar;
impermanent loss berlaku penuh untuk LP.

### 3.4 WzkLTC (`contracts/WzkLTC.sol`, 69 baris) + ForgeToken (`contracts/ForgeToken.sol`, 54 baris)

- **WzkLTC:** wrapped native gaya WETH — `deposit()` payable mencetak
  1:1, `withdraw(value)` membakar dan mengembalikan zkLTC, ERC-20 standar
  (transfer/approve/transferFrom), `receive()` = deposit.
- **ForgeToken (FGE):** ERC-20 fixed supply, seluruh supply ke deployer di
  constructor, tanpa mint/burn/owner setelah itu. Token contoh resmi proyek
  supaya DEX punya pasangan tradeable sejak hari pertama.

### 3.5 ForgeLaunchpad (`contracts/ForgeLaunchpad.sol`, 179 baris)

Berisi `ForgeLaunchToken` (ERC-20 fixed supply ke creator) +
`ForgeLaunchpad` (immutable factory + WzkLTC):
- `launch(name,symbol,supply,description)` — buat token, catat di registry.
- `launchAndSeed(name,symbol,supply,description,tokenForLP)` payable —
  buat token + pair vs WzkLTC + seed likuiditas awal dalam satu transaksi.
- `launchCount()`, `getLaunch(id)`, `launchIdOf(token)`, event
  `TokenLaunched`. Validasi nama/simbol/supply/deskripsi di `_validate`.
- Contoh nyata: BAKE (launchAndSeed) dan ROAST (launch lalu seed terpandu).

Limitasi jujur: token launch **tidak divetting**; creator memegang sisa
supply dan LP awal, bisa rug. UI + SECURITY.md menyatakan ini terbuka.
Tidak ada bonding curve/graduation seperti LitPump — modelnya langsung
pair AMM.

### 3.6 ForgeEscrowV2 — ERC-20 + split + arbiter (`contracts/ForgeEscrowV2.sol`, 371 baris)

Kontrak pendamping, bukan pengganti inti. Tambahan dari inti:
- **Multi-token:** `token = address(0)` berarti native zkLTC; selain itu
  ERC-20 apa pun (FGE, BAKE, token launch). Funding ERC-20 diverifikasi
  dari selisih saldo kontrak sebelum/sesudah `transferFrom` — token
  fee-on-transfer **ditolak** karena jumlah diterima tidak persis.
- **Split payment:** `splitRecipients[]` + `splitBps[]` (maks 10 penerima,
  total harus 10.000 bps); rilis membagi otomatis, sisa pembulatan ke
  penerima terakhir. Terbukti 70/30 → 420/180 FGE persis.
- **Dispute arbiter:** arbiter dipilih berdua saat agreement dibuat
  (`address(0)` = tanpa dispute). Buyer/seller bisa `openDispute` pada
  milestone `Delivered` → state `Disputed`, approve/claim beku; hanya
  arbiter yang `resolveDispute(releaseToSeller)` → rilis (dengan split)
  atau refund.
- Pull payment terpisah: `withdraw()` native, `withdrawToken(token)`.
- Statistik: agreement, aktif, milestone selesai, dispute dibuka/diselesaikan.
- Batas sama dengan inti: maks 20 milestone, review 60 detik–90 hari,
  maks 10 split.

Kode kunci dispute (persis dari file):

```solidity
/// @notice Either side can dispute a delivered milestone when an arbiter
///         was agreed up front. While disputed, approve/claim are frozen.
function openDispute(uint256 id, uint256 index) external {
    Agreement storage a = _get(id);
    require(msg.sender == a.buyer || msg.sender == a.seller, "only buyer or seller");
    require(a.arbiter != address(0), "no arbiter agreed");
    Milestone storage m = _milestone(a, index);
    require(m.state == MilestoneState.Delivered, "milestone not delivered");
    m.state = MilestoneState.Disputed;
    disputesOpened += 1;
    emit DisputeOpened(id, index, msg.sender);
}

/// @notice The agreed arbiter decides: release (with splits) or refund.
function resolveDispute(uint256 id, uint256 index, bool releaseToSeller) external {
    Agreement storage a = _get(id);
    require(msg.sender == a.arbiter, "only arbiter can resolve");
    Milestone storage m = _milestone(a, index);
    require(m.state == MilestoneState.Disputed, "milestone not disputed");
    disputesResolved += 1;
    if (releaseToSeller) {
        _release(a, m);
    } else {
        m.state = MilestoneState.Refunded;
        _credit(a, a.buyer, m.amount);
    }
    emit DisputeResolved(id, index, releaseToSeller, m.amount);
    _settleCheck(a);
}
```

Limitasi: arbiter dipercaya penuh oleh desain (bisa kolusi/berpihak);
escrow ERC-20 percaya perilaku tokennya selain cek jumlah funding.

### 3.7 ForgeSuite — Invoice + Retainer + Certificate + Reputation (`contracts/ForgeSuite.sol`, 444 baris)

- **ForgeInvoice:** `createInvoice(title,description,amount,deadline,
  reviewPeriod)` oleh seller → link `#/invoice/<id>` dibagikan;
  `payInvoice(id)` payable oleh siapa pun (jadi buyer) membuat + men-fund
  agreement 1 milestone di escrow inti dalam satu alur; `cancelInvoice`
  (seller, sebelum dibayar); `approveInvoice`/`refundInvoice` meneruskan
  aksi buyer ke escrow; `withdrawRefund` menarik refund yang mendarat di
  kontrak invoice. Pembayaran tetap masuk escrow kontrak — bukan transfer
  langsung ke seller. Terbukti: invoice dibayar → agreement #8 → approve →
  seller withdraw.
- **ForgeRetainer:** buyer fund di muka `amountPerPeriod × periods`;
  `duePeriods(id)` menghitung periode jatuh tempo dari `startAt`;
  seller `claim(id)` menarik periode yang sudah due (pull payment);
  buyer `cancel(id)` me-refund periode masa depan, periode yang sudah due
  tetap bisa di-claim seller (`claimableCap`). Terbukti claim 1 periode +
  cancel refund 0,001 zkLTC.
- **ForgeCertificate (FPCT, ERC-721):** `mintCertificate(agreementId)`
  hanya untuk buyer/seller agreement yang sudah `Completed` di escrow
  inti, sekali per pihak per agreement (`mintedFor`); `tokenURI` metadata
  JSON on-chain (`data:application/json;utf8,...`), tanpa server metadata.
  Terbukti NFT #1 ter-mint.
- **ForgeReputation:** baca-saja, rumus transparan dan bisa dihitung ulang
  siapa pun dari state publik yang sama:
  **+25** per agreement Completed sebagai seller, **+10** per milestone
  Released sebagai seller, **−15** per milestone Refunded sebagai seller,
  **+5** per milestone Released sebagai buyer, lantai 0. Mengembalikan juga
  rincian hitungan + volume sebagai seller. Terbukti skor seller tes naik
  40 → 75 setelah pekerjaan selesai. Limitasi: bisa diinflasi wash
  agreement antar wallet sendiri.


---

## 4. FRONTEND — STACK, HALAMAN, MENU, DATA LIVE, DESAIN

### 4.1 Stack persis

Dari `frontend/package.json`:
- Runtime: `react ^19.0.0`, `react-dom ^19.0.0`, `ethers ^6.13.0`,
  `lucide-react ^0.460.0`.
- Build: `vite ^6.0.0`, `@vitejs/plugin-react ^4.3.0`,
  `typescript ^5.6.0`, `tailwindcss ^3.4.0`, `postcss`, `autoprefixer`.
- Script: `npm run dev`, `npm run build` (`tsc -b && vite build`),
  `npm run preview`. Vite `base: './'`, routing hash (`#/dashboard`,
  `#/agreement/3`, `#/invoice/1`) supaya build statis jalan di hosting
  mana pun tanpa rewrite rules.
- Font Google Fonts: Sora (display), Inter (body), JetBrains Mono (angka/
  alamat).
- Tanpa backend/database/indexer/API key. Browser → RPC publik langsung.

Penyimpangan dari directive awal (jujur, sudah diterima user dengan
melanjutkan pembangunan): tanpa Hardhat (solc-js + script Python + tes live
testnet), tanpa RainbowKit/wagmi (wallet injected Ethers v6 + embedded
wallet sendiri), tanpa OpenZeppelin (kontrak mandiri), tanpa Framer Motion
(animasi CSS).

### 4.2 Struktur file frontend (baris persis malam ini)

```
frontend/
  index.html                    judul, meta, favicon SVG, font
  package.json                  dependensi di atas
  tailwind.config.js            warna, font, shadow, animasi
  vite.config.ts
  src/main.tsx                  entry
  src/App.tsx              288  shell, nav utama, drawer garis tiga, routing
  src/index.css             42  base style + .input/.label
  src/lib/chain.ts         247  alamat kontrak, ABI, baca data, format,
                                X_PROFILE (konstanta username X)
  src/lib/suite.ts         250  alamat/ABI suite, baca data DEX/launchpad/dll
  src/lib/wallet.tsx       315  connect injected + embedded, status tx
  src/lib/account.ts       184  embedded wallet crypto + profil lokal
  src/lib/authConfig.ts     35  GOOGLE_CLIENT_ID, X_CLIENT_ID, EMAIL_CODE_API
  src/components/ui.tsx    178  komponen UI bersama
  src/components/AgreementCard.tsx 50
  src/components/AuthModal.tsx    491  sign-in sheet, backup seed, unlock
  src/components/ProfileEdit.tsx  329  edit nickname/foto, connect X/Gmail
  src/pages/Intro.tsx      313  docs-entry (pintu masuk)
  src/pages/Landing.tsx    445  overview produk (di balik Launch App)
  src/pages/Dashboard.tsx  126
  src/pages/Create.tsx     306
  src/pages/Agreement.tsx  293
  src/pages/My.tsx          85
  src/pages/Activity.tsx    45
  src/pages/EscrowPlus.tsx 406  advanced escrow (V2)
  src/pages/Invoice.tsx    474  invoice + retainer
  src/pages/Swap.tsx       383  swap + liquidity
  src/pages/Launchpad.tsx  188
  src/pages/Faucet.tsx     207
  src/pages/Profile.tsx    240  profil + reputasi + keamanan akun
  src/pages/Docs.tsx       155
```

Total kode frontend ±5.100 baris (di luar package-lock).

### 4.3 Pintu masuk dan semua rute

- **`#/` (home) = Intro/docs-entry** — pengunjung mendarat di dokumentasi
  dulu, bukan langsung aplikasi: sidebar (Introduction, How escrow works,
  Get started, The suite, Security model, Contracts, FAQ), statistik
  escrow live, tombol jelas **Launch App**. Pola seperti beta.auralaunch.org
  sesuai permintaan user.
- `#/overview` Landing produk; `#/dashboard`; `#/create`;
  `#/agreement/<id>`; `#/my`; `#/activity`; `#/escrow-plus`;
  `#/invoice` + `#/invoice/<id>` (link bayar); `#/retainer`;
  `#/swap`; `#/liquidity`; `#/launchpad`; `#/faucet`; `#/profile`;
  `#/docs`.
- **Escrow memegang navigasi utama** (Dashboard, Create, My agreements,
  Activity). **Menu garis tiga / drawer sisi kanan** berisi:
  ESCROW (Dashboard, Create, My agreements, Activity, Advanced escrow
  "Token · split · arbiter", Invoices "Payment links", Retainers
  "Recurring pay"), TRADE (Swap "ForgeDEX AMM", Add LP/Liquidity,
  Launchpad "Launch a token"), EARN & LEARN (Faucet + check-in,
  Profile & reputation, Documentation).
- **X social di paling bawah:** ikon X + @ForgePact di footer dan bawah
  drawer → https://x.com/ForgePact (tab baru). Username satu konstanta
  `X_PROFILE` di `frontend/src/lib/chain.ts`; ganti di situ + rebuild bila
  username final berbeda. Akunnya dibuat user nanti.
- **Toggle EN/ID:** ringkasan Bahasa Indonesia di landing; UI utama Inggris
  untuk reviewer internasional.

### 4.4 Isi halaman kunci

- **Dashboard:** volume escrow, terkunci, agreement aktif, milestone
  terbayar, agreement terakhir, aktivitas terakhir — semua live dari
  `stats()` + event log. Tanpa angka karangan.
- **Create:** seller, judul, deskripsi, milestone dinamis (judul, jumlah,
  deadline, review period jam), total otomatis, opsi fund sekarang.
  Default deadline +7/+14 hari, review **72 jam**. **Konfirmasi eksplisit
  sebelum fund:** ringkasan total pembayaran, semua milestone + nominal +
  deadline masing-masing, review period, ketentuan refund, ketentuan
  seller claim, checkbox wajib buyer menyatakan syarat sudah benar.
- **Agreement detail:** status, buyer/seller, timeline milestone, delivery
  note, riwayat on-chain, link explorer, tombol aksi sesuai peran
  (fund/cancel/deliver/approve/claim/refund), konfirmasi yang sama sebelum
  fund dari halaman ini.
- **Swap/Liquidity:** pilih token, quote live dari reserves, price impact,
  slippage setting, posisi LP user, tambah/tarik likuiditas.
- **Launchpad:** daftar token launch live dari kontrak, detail, launch
  token baru (+ seed), link ke swap pair-nya.
- **Faucet:** claim 0,01, check-in, progress streak 7 hari, poin,
  countdown claim berikutnya, saldo pool live, riwayat, panduan faucet
  resmi untuk yang saldo kosong.
- **Profile:** nickname/foto, saldo, withdrawable + withdraw, reputasi
  on-chain, edit profile, keamanan akun (lihat seed dengan password,
  lock, lupakan perangkat).
- **Docs:** cara kerja, arsitektur, "Verify it yourself" (verified source,
  ABI, deploy tx, hasil tes, diagram state machine), "No zkLTC? Start
  here", keamanan + limitasi.

### 4.5 Cara data dan transaksi bekerja

- **Baca tanpa wallet:** `ethers.JsonRpcProvider` ke RPC resmi,
  `staticNetwork` 4441. Statistik dashboard termuat ±2 detik (terverifikasi
  di browser 15 Des 16:28 WIB: volume 0,043, terkunci 0,03, 8 agreement
  5 aktif, 3 milestone terbayar 0,011 — angka saat itu).
- **Event log:** RPC membatasi `eth_getLogs` maks 3.000 blok;
  `fetchEvents` memindai mundur per **2.500 blok** sampai cukup event
  (default 60). Activity/agreement sangat lama bisa tidak muncul di 60
  event terakhir — keterbatasan diketahui.
- **Wallet injected:** `eth_requestAccounts`, cek chain, switch/add
  jaringan LiteForge 4441 otomatis (nama, simbol zkLTC, RPC, explorer
  resmi), listener akun/chain. Browser tanpa wallet menampilkan pesan
  jujur "No EVM wallet found. Install MetaMask or Rabby, then reload."
  (terverifikasi klik langsung).
- **Embedded wallet:** signer lokal dari seed terenkripsi (bagian 5),
  abstraksi signer yang sama untuk semua fitur.
- **Status transaksi:** signing → pending (hash) → confirmed (link
  explorer) → error. Error diterjemahkan: penolakan wallet, alasan revert
  kontrak, saldo kurang → diarahkan ke faucet + panduan langkah demi
  langkah. Pengguna tanpa zkLTC tidak berhenti: tombol faucet resmi
  https://faucet.testnet.liteforge.zeeve.net/ + faucet internal ForgePact.
- **Desain:** dark premium navy/charcoal (`ink #070b16`, `navy #0a101f`,
  `panel #0e1526`), violet `#7c6cf0` + cyan/teal `#2dd4bf` terkendali,
  amber/rose untuk status, Sora/Inter/JetBrains Mono, kartu shadow halus,
  animasi masuk CSS, responsif HP + desktop (screenshot bagian 10).
- Keterbatasan frontend: daftar agreement dibaca per id (makin banyak
  agreement makin banyak `eth_call` — cukup skala testnet); tanpa
  notifikasi email/push; profil tidak publik (bagian 5).

---

## 5. AUTH & PROFIL — GMAIL, EMBEDDED WALLET, SEED, X, KODE EMAIL

### 5.1 Yang jalan penuh sekarang (tanpa setup tambahan)

- **Sign-in sheet** di semua tombol connect: Login dengan Gmail, Connect
  wallet MetaMask/Rabby, Login pakai X + kode email, buat wallet baru,
  import seed, unlock akun perangkat.
- **Embedded wallet otomatis:** login Gmail/buat akun → wallet baru dibuat
  **lokal di browser**, seed terenkripsi password user
  (**PBKDF2-HMAC-SHA256 210.000 iterasi → AES-256-GCM**), hanya tersimpan
  di localStorage browser itu, **auto-lock 15 menit**, lock/logout,
  lupakan perangkat. Bisa transaksi semua fitur tanpa extension.
- **Backup seed phrase wajib:** tampil sekali + peringatan keras, checkbox
  paham risiko, konfirmasi 3 kata acak, unduh file backup terenkripsi,
  import/restore dari seed (alamat sama terbukti), lihat seed lagi dengan
  password di Keamanan Akun. Seed **tidak pernah** ke server/log/repo/
  screenshot. ForgePact tidak punya server untuk menerimanya.
- **Edit Profile:** nickname + foto profil (upload, crop tengah persegi,
  resize ≤256px), tampil di header/drawer/profil, ekspor/impor profil
  JSON. Profil **lokal per alamat wallet, bukan on-chain, tidak terlihat
  pengunjung lain** — dinyatakan di UI.
- **Connect X (manual):** kode unik `FORGEPACT-XXXXXX` ditulis user di
  bio/post X + tempel link bukti; status jujur "terhubung (manual)",
  bukan bukti kriptografis.
- **Connect Gmail:** alamat tersimpan di profil, status jujur "belum
  terverifikasi Google" sampai OAuth dikonfigurasi.

### 5.2 Yang menunggu user (titik integrasi siap, belum aktif)

Konstanta di `frontend/src/lib/authConfig.ts`, panduan persis di
`docs/auth-setup.md`. Client ID adalah identifier publik; client secret/
kunci email tidak boleh masuk frontend/repo.

1. **Google Client ID** — gratis ±5 menit: Google Cloud Console → proyek
   ForgePact → OAuth consent External (scope hanya openid/email/profile)
   → OAuth client Web application → Authorized JavaScript origins =
   origin situs (tambah origin interim + GitHub Pages sekalian) → salin
   Client ID ke `GOOGLE_CLIENT_ID`, rebuild, redeploy. Hasil: tombol
   Google resmi, email berstatus "terverifikasi Google", wallet
   dibuat/unlock dalam alur yang sama. Catatan jujur: ID token di-decode
   di browser; untuk hal bernilai, verifikasi server-side (tokeninfo/JWKS)
   disarankan.
2. **X Client ID** — developer.x.com free tier, OAuth 2.0 Public client
   PKCE, scope `tweet.read users.read`, callback origin situs → salin ke
   `X_CLIENT_ID`. Menggantikan connect manual.
3. **Backend kode email** untuk login X + kode verifikasi: situs statis
   tidak bisa mengirim email. Kontrak API siap: `POST /request-code`
   `{xHandle}` dan `POST /verify-code` `{xHandle, code}`; backend wajib
   memegang pemetaan X↔Gmail↔wallet (profil lokal saja tidak bisa
   dicari), kode 6 digit di-hash, kedaluwarsa **10 menit**, maks **5**
   percobaan, maks 3 kode/handle/jam, respons selalu `200 {ok:true}` agar
   tidak membocorkan akun terdaftar, kode tidak pernah di-log. Layanan
   email free tier: Resend/Brevo/Mailjet, kunci hanya di backend. Set
   `EMAIL_CODE_API` untuk mengaktifkan. Setelah kode terverifikasi pun
   wallet tetap unlock lokal dengan password — kode email membuktikan
   identitas, tidak membawa seed. UI saat ini menyatakan **belum aktif**;
   tidak ada kode pura-pura terkirim.

### 5.3 Risiko auth (jujur)

Embedded wallet = risiko perangkat/browser (malware, ekstensi jahat, XSS,
komputer bersama). Testnet saja; jangan dana mainnet besar; MetaMask/Rabby
tetap lebih aman. Lupa password + hilang seed = akun hilang permanen,
tidak bisa dipulihkan siapa pun. Profil lokal tidak publik; nickname/foto
orang lain tidak terlihat. Detail di `SECURITY.md`.

---

## 6. FAUCET + DAILY CHECK-IN — MEKANISME PERSIS

Kontrak ForgeFaucet (bagian 3.2), sesuai perintah user 15 Des 15:29 WIB:

- **Faucet:** **0,01 zkLTC per claim, 1x per 24 jam per alamat wallet.**
  Cooldown ditegakkan kontrak; claim kedua dalam 24 jam revert. Claim
  hanya bila pool cukup; bila pool kosong revert dengan pesan arahkan ke
  faucet resmi.
- **Daily check-in:** 10 poin per check-in. **Streak 7 hari berturut-turut
  → bonus 0,1 zkLTC, lalu reset ke hari 1**, begitu seterusnya.
- **Definisi "hari" (jendela bergulir, didokumentasikan di UI+docs):**
  check-in berikutnya terbuka **20 jam** setelah check-in terakhir;
  streak selamat bila check-in dalam **48 jam**; lewat 48 jam tanpa
  check-in (dan streak belum 7) streak reset ke hari 1.
- **Bonus saat pool kurang:** check-in hari ke-7 tetap tercatat, streak
  tertahan di 7, bonus bisa di-claim kemudian via `claimStreakBonus()`
  setelah pool di-refill. Tidak ada janji yang pool-nya tidak cukup.
- **Pool:** awal 0,012 zkLTC; tes claim 0,01 jalan, claim kedua revert,
  check-in tercatat streak 1/10 poin, check-in kedua revert, 0,008 hasil
  tes dikembalikan sebagai refill terdokumentasi. **Pool malam ini:
  0,01 zkLTC** (dicek via explorer API), tampil live di UI. Refill dari
  faucet resmi (0,05/24 jam) adalah tap berkala user/builder. Bonus 0,1
  butuh pool ≥0,1 — saat ini **belum cukup untuk satu bonus pun**; ini
  keterbatasan dana testnet yang dinyatakan terbuka.
- **Belum teruji live:** bonus hari ke-7 (butuh 7 hari nyata). Logikanya
  ada di kontrak dan jalur claim-saat-pool-kurang sudah dirancang.
- **Risiko Sybil:** multi-wallet bisa claim berkali-kali; dinyatakan
  terbuka, wajar untuk faucet testnet. Statistik kontrak: total claim,
  total check-in, total bonus, total terbayar — semua publik.

Kode kunci (persis dari file):

```solidity
function claimFaucet() external nonReentrant {
    User storage u = users[msg.sender];
    require(
        u.lastClaimAt == 0 || block.timestamp >= uint256(u.lastClaimAt) + FAUCET_COOLDOWN,
        "faucet cooldown: one claim per 24 hours"
    );
    require(address(this).balance >= FAUCET_AMOUNT, "pool empty: use the official faucet");
    u.lastClaimAt = uint64(block.timestamp);
    u.totalClaimed += FAUCET_AMOUNT;
    totalFaucetClaims += 1;
    totalPaidOut += FAUCET_AMOUNT;
    emit FaucetClaimed(msg.sender, FAUCET_AMOUNT, uint64(block.timestamp + FAUCET_COOLDOWN));
    (bool ok, ) = msg.sender.call{value: FAUCET_AMOUNT}("");
    require(ok, "transfer failed");
}
```

```solidity
function checkIn() external nonReentrant {
    User storage u = users[msg.sender];
    uint256 nowTs = block.timestamp;
    if (u.lastCheckInAt != 0) {
        require(nowTs >= uint256(u.lastCheckInAt) + CHECKIN_UNLOCK, "already checked in today");
        if (nowTs > uint256(u.lastCheckInAt) + CHECKIN_WINDOW && u.streak < STREAK_TARGET) {
            u.streak = 0; // missed a day: streak resets
        }
    }
    if (u.streak < STREAK_TARGET) {
        u.streak += 1;
    }
    u.lastCheckInAt = uint64(nowTs);
    u.totalCheckIns += 1;
    u.points += uint32(POINTS_PER_CHECKIN);
    totalCheckIns += 1;
    emit CheckedIn(msg.sender, u.streak, u.points, uint64(nowTs + CHECKIN_UNLOCK));

    if (u.streak == STREAK_TARGET && address(this).balance >= STREAK_BONUS) {
        _payBonus(u);
    }
}
```


---

## 7. TES & BUKTI — SEMUA SUITE, TX HASH, ANGKA LIVE

Semua tes adalah transaksi asli di LiteForge chain 4441 dengan wallet
asli, bukan simulasi lokal. Hash lengkap di `deployments/test-results.json`,
`deployments/test-results-suite.json`, `deployments/suite.json`.
Explorer: https://explorer.testnet.liteforge.zeeve.net/tx/<hash>

### 7.1 Suite escrow inti — 29/30 assertion

`test/e2e_test.py` (185 baris), buyer wallet proyek + seller wallet tes.
Yang 1 gagal adalah bug float di assertion tes sendiri
(`int(0.009*10**18)` = 9.000.000.000.000.001 vs nilai kontrak persis
9.000.000.000.000.000), sudah diperbaiki; suite tidak dijalankan ulang
penuh agar statistik publik tidak dikotori agreement tes baru.

Jalur sukses: Agreement A 2 milestone (0,004+0,003, review 90 detik)
create→fund 0,007→deliver→approve→withdraw 0,004→deliver→tunggu review
100 detik→claim 0,003→Completed→withdraw. Agreement B 1 milestone 0,002
deadline 75 detik → fund → deadline lewat → refund → Closed → withdraw.
Agreement C create → cancel sebelum funding → Cancelled.
Jalur revert terbukti (11 transisi ilegal): fund jumlah salah; seller
mencoba fund; buyer mark delivered; approve sebelum delivery; refund
sebelum deadline (2x); claim sebelum delivery; seller approve sendiri;
buyer refund milestone delivered; claim selama review berjalan; fund
agreement cancelled; create seller alamat nol.

Tx bukti utama:
- Deploy 0xee5ccdb21e8480f70482669687c62de7d6661a77b2b427fdcdd96b0cc49a4442
- Create A 0xeb56006aebd22449195303fae0ffa162e79c7a05b02ecd16dbe1d1fd5f1bc77b
- Fund A 0x0c1d794a349a5758385cbff12d29b4eb3d793e22b2168bf749c34b6478d4f8d2
- Deliver A0 0x9d090d6e84378181e47917346b6eb23438f01b9fd7dc488a3660d5b0bc14844f
- Approve A0 0x6e8f7057283742fb35b244e504925b17a284b6abbbc8d9f0df390a6115b1ffc2
- Withdraw seller 0xdaf0f3fda3b7a708a1a7a07a60b9571355b1042b4e9aba4ecc1dd410f74c08dc
- Claim A1 0xb5fcc444e52ab0d02440c331c0d35d35db78e0f7ccc7e7ce53e24224ac393c86
- Refund B 0xd1a74ddaed53f10eb0ac0ac0462d09de5f674ca1ca7dbdd93ed48d0b96a448fc
- Cancel C 0x4d033acd69e81174449e3911cb5f845b6efffc4d81dd3314a99f0c09c57c1cff
  (create) / cancel tercatat di test-results.json

### 7.2 Suite ekspansi — 21/21 assertion

Semua lulus, antara lain: pair FGE/WzkLTC ter-seed; swap zkLTC→FGE
(+221,63 FGE) tx 0x3f227fe101fefa546c473a697a12bb5a50fd2fc7a6752e0c2fab08aa739a0d25;
swap balik FGE→zkLTC; slippage revert; add liquidity mint LP; remove
liquidity burn LP; launchAndSeed BAKE + seed pool satu tx
0x4f2bba5ac59afc9fa28c188ddcd359780a9642836b58df8532a18a1a615bbfd0;
launch biasa ROAST + seed terpandu; swap zkLTC→BAKE; swap token→token
multi-hop FGE→WzkLTC→BAKE; split 70/30 terbagi persis 420/180 FGE;
escrow token BAKE fund+release+withdraw; claim beku selama dispute;
arbiter release 0,001 zkLTC; arbiter refund 0,0005 zkLTC; invoice dibayar
masuk agreement #8; invoice approve+withdraw; sertifikat NFT #1 metadata
on-chain; retainer claim 1 periode; retainer cancel refund 0,001;
reputasi seller 40→75.
Modal suite: klaim faucet resmi wallet seller 0,05 zkLTC hari itu, 0,02
dipindah ke buyer; seed pool FGE 0,004 zkLTC+2.000 FGE, BAKE 0,002,
ROAST 0,001 (total seed 0,007 zkLTC). Pool faucet tidak disentuh.

### 7.3 Suite auth/profil — 20/20 E2E + unit crypto

Unit: seed roundtrip, password salah ditolak, import seed alamat sama,
seed invalid ditolak, profil roundtrip, keystore tanpa kata seed.
E2E browser Chrome 20/20: docs-entry, sign-in sheet, opsi Gmail/X,
pemberitahuan OAuth jujur, buat wallet via alur Gmail, backup + konfirmasi
kata, keystore terenkripsi, edit profile, nickname, kode X label manual,
upload foto, lock, password salah ditolak, unlock, lalu **transaksi nyata
embedded wallet**: daily check-in terkonfirmasi
https://explorer.testnet.liteforge.zeeve.net/tx/0xd59c1cd5d439647f36b07370b23b24efdf600f22b24fafad970e68dff5181fc9
(wallet tes 0x73d360F88a32cEDf6bD4BB2979C2540dA6552172 didanai 0,0015 zkLTC
dari wallet proyek; pool faucet tidak disentuh).

### 7.4 Verifikasi web langsung (15 Des 16:28 WIB + malam ini)

Browser sungguhan membuka URL publik: data live termuat ±2 detik
(volume 0,043, terkunci 0,03, 8 agreement 5 aktif, 3 milestone terbayar
0,011 saat itu), kartu latest agreement #7 "Logo and brand kit for a
bakery" tampil, Dashboard + Faucet jalan tanpa connect (pool 0,01),
tombol Connect Wallet merespons benar di browser tanpa wallet (pesan
install MetaMask/Rabby, tanpa crash). Malam ini URL terakhir
https://equal-purple-aduf1.ship.place/ dicek HTTP 200; explorer API
mengonfirmasi escrow saldo 0,03 zkLTC `is_verified:true`, faucet pool
0,01 `is_verified:true`, EscrowV2 `is_verified:true`.
**Belum teruji:** connect + signing memakai wallet browser user sendiri
(MetaMask/Rabby di perangkat user) — jalur kodenya ada dan embedded
wallet sudah terbukti transaksi, tapi klik wallet user belum pernah
dilakukan.

### 7.5 Angka live terakhir

- Escrow inti: **9 agreement** (8 + invoice #8), volume **0,044 zkLTC**,
  terkunci **0,03 zkLTC** (saldo kontrak malam ini persis 0,03 — akuntansi
  cocok), released 0,011, refunded 0,002, milestone terbayar 3+.
  Komposisi: suite tes 3 agreement/0,009, seed demo 1/0,010, demo rapi
  3 agreement (roastery, bot Telegram, bakery), 1 agreement pengujian
  frontend 0,007, 1 invoice. Semua wallet sendiri.
- EscrowV2: 4 agreement, 1 aktif, 3 milestone selesai, 2 dispute
  dibuka+diselesaikan (1 release, 1 refund).
- DEX: 3 pair (FGE, BAKE, ROAST vs WzkLTC), seed awal total 0,007 zkLTC.
- Launchpad: 2 token launch (BAKE, ROAST).
- Faucet: pool **0,01 zkLTC**; claim + check-in teruji; bonus belum pernah
  terbayar (streak 7 hari belum ada, pool belum cukup untuk 0,1).
- Sertifikat NFT: 1 ter-mint. Reputasi seller tes: 75.
- Biaya pembangunan sampai sini: **0 rupiah** — semua dana testnet gratis
  dari faucet resmi.

---

## 8. EKSTERNAL — SUDAH PUBLIK, BELUM PUBLIK, DRAF SUBMIT, URUTAN KERJA

### 8.1 Sudah publik

1. **Semua kontrak live + source terverifikasi** di explorer (bagian 2.1),
   termasuk pair + token launch (15/15). ABI dipublikasikan di repo lokal
   `deployments/`.
2. **URL web publik interim** https://equal-purple-aduf1.ship.place/
   (docs-entry dulu, Launch App ke aplikasi, tanpa trust prompt,
   kedaluwarsa 22 Des 2026). URL sebelumnya hari ini:
   tin-piano-flh8h.ship.place (versi sebelum suite) dan
   cyclic-piano-tw5nt.ship.place (versi suite sebelum auth) — hosting
   gratis ship.page tidak bisa update in-place, tiap deploy URL berubah.
   Jangan bagikan URL lama.
3. **Semua transaksi tes/demo terlihat publik**, termasuk judul agreement
   dan delivery note lama ke example.com dari suite awal (data tes yang
   kelihatan sebagai data tes; agreement demo baru sudah realistis).
4. **Submit SapaDulu ke Testnet Hub sudah terkirim** 15 Des pagi: nama
   SapaDulu, website https://rdwqkq.csb.app/ (CodeSandbox, trust prompt),
   kategori SOCIAL, deskripsi buku tamu + saweran, deployed yes,
   X @Ansharzcv, Telegram @Lyinn1, jawaban jujur belum gabung grup.
   Respons HTTP 200 `{"ok":true}`, menunggu review, belum ada listing.
   Kontrak SapaDulu masih live di chain (2 sapaan, 0,001 zkLTC).

### 8.2 Belum publik / blocker (tap user)

1. **Repo GitHub publik + GitHub Pages** — repo lokal siap push, commit
   terakhir `34d5a25`, bersih dari secret (di-grep). Login GitHub
   tersimpan ditolak; kartu aman menunggu user. Ini membuka URL permanen.
2. **Telegram** — join https://t.me/litecoinvm + DM @DrZuler konfirmasi
   submit (instruksi form). Draf DM siap di `docs/telegram-dm-draft.md`,
   sudah diperbarui ke URL suite + klarifikasi SapaDulu. Bagian user.
3. **Submit ForgePact** — belum dilakukan, menunggu keputusan user.
   Double-submit (SapaDulu + ForgePact) dari akun sama harus diklarifikasi
   di DM agar tidak terbaca spam.
4. **Akun X @ForgePact** — dibuat user; link footer/menu sudah menunjuk
   https://x.com/ForgePact. Pencarian web tidak menemukan akun bernama
   itu, tapi itu bukan bukti username kosong.
5. **Google Client ID + X Client ID** — langkah di bagian 5.2.
6. **Backend kode email** — kontrak API siap, butuh backend + layanan
   email milik user.
7. **Refill pool faucet** berkala dari faucet resmi, terutama agar bonus
   streak 0,1 benar-benar terbayar (pool sekarang 0,01).

### 8.3 Draf form submit final (belum dikirim, `docs/submission-draft.md`)

- **Name:** ForgePact
- **Website:** https://equal-purple-aduf1.ship.place/ (interim,
  kedaluwarsa 22 Des 2026; ganti URL GitHub Pages begitu siap — jangan
  submit URL kedaluwarsa bila Pages sudah ada)
- **Category:** DEFI (kategori hub terlihat: INFRASTRUCTURE / DEFI / NFT /
  SOCIAL & GAMING / RWA & AI; bila form menawarkan Payments/Utility,
  pilih itu — escrow adalah payments)
- **Description:** "Milestone escrow for freelance work on LitVM — buyers
  lock zkLTC in a smart contract, sellers deliver stage by stage, approved
  milestones release automatically; silent clients cannot hold delivered
  work hostage, undelivered milestones refund after the deadline. No
  custodian, no admin key, every contract source-verified. Around the
  escrow: a DEX (swap + LP), token launchpad, ERC-20/team-split/arbiter
  escrow, invoice payment links, retainers, on-chain reputation,
  completion-certificate NFTs, and a zkLTC faucet with daily check-in
  streaks so new users can start with zero balance. The site opens on
  documentation; the app is behind Launch App. Sign in with MetaMask/Rabby
  or a built-in ForgePact account (embedded wallet with seed-phrase
  backup, edit profile with nickname/photo, connect X + Gmail) — no
  extension needed to try escrow, swap, or the faucet."
- **Deployed:** yes — escrow 0x8919da4cc9236db3a95c2f6c49ae6d001b7aa8b1,
  faucet 0x2a6928a55187ae666e348fd60407465a1b3343cf, router
  0x98e754ed606a34012bbe4d1647eb02de44e5c882, launchpad
  0x600aa9efe8897acebcb3b9967ca0c093f6368c53, escrow V2
  0x42aa2cc1520d2fd1e135b5190287b439f5f0205c, invoice, retainer,
  certificate, reputation, FGE, WzkLTC — semua source-verified.
- **X:** @ForgePact (dibuat owner) · owner @Ansharzcv
- **Telegram:** @Lyinn1; join grup + DM @DrZuler oleh user.
- **Catatan reviewer:** SapaDulu disubmit lebih dulu hari yang sama oleh
  akun yang sama; ForgePact proyek utamanya — sebut di DM.

### 8.4 Urutan kerja yang disarankan (agar tidak dua kali)

1. **GitHub dulu:** push repo + GitHub Pages sampai URL permanen ada.
2. **Baru Client ID:** buat Google/X Client ID memakai origin permanen
   (tambah origin interim sekalian bila mau tes malam ini), isi
   `authConfig.ts`, rebuild, redeploy ke Pages.
3. **Akun X @ForgePact** boleh kapan saja, tapi jangan taruh link interim
   di bio/postingan (mati 22 Des).
4. **Terakhir Telegram + submit:** join grup, submit ForgePact dengan URL
   permanen, DM @DrZuler pakai draf (perbarui URL-nya) + klarifikasi
   SapaDulu.
5. Pengingat cek sudah terpasang **20 Des pagi** sebelum URL interim
   kedaluwarsa 22 Des.

---

## 9. KEPUTUSAN — SUDAH DIAMBIL USER vs MENUNGGU KOREKSI

### 9.1 Sudah diputuskan user (tidak perlu dijawab lagi)

1. Nama tetap **ForgePact** (15 Des 16:45), setelah membandingkan nama
   ekosistem dan alternatif (SilverPact/Hallmark/dll ditolak/diabaikan).
2. Escrow produk utama; DEX swap+LP, launchpad, invoice, reputasi, split,
   retainer, dispute, NFT, multi-token ditambahkan mengelilinginya.
3. Menu garis tiga/drawer untuk opsi lain; X social di paling bawah.
4. Pintu masuk docs dulu (pola beta.auralaunch.org), aplikasi di balik
   Launch App.
5. Faucet 0,01/24 jam + check-in streak 7 hari bonus 0,1 reset.
6. Login Gmail + wallet otomatis + backup seed; edit profile nickname+
   foto, connect X/Gmail, login X + kode email.
7. Telegram + GitHub dikerjakan user sendiri; sisanya builder.
8. Konfirmasi eksplisit sebelum fund + panduan faucet untuk saldo kosong.
9. Verify source dengan setting persis deployment + publikasikan ABI +
   link verified contract.

### 9.2 Menunggu koreksi/keputusan user (jawab bernomor)

1. **Submit ForgePact ke hub, atau biarkan SapaDulu saja?** (Rekomendasi
   builder: submit ForgePact + klarifikasi di DM.)
2. **Kategori hub:** DEFI, atau Payments/Utility bila form menyediakan?
3. **Deskripsi form** di bagian 8.3 — setuju atau ganti wording?
4. **Nama repo GitHub** usulan `forgepact`, publik, akun kontoru-agent —
   setuju? Sekalian username X final @ForgePact atau lain?
5. **Batas kontrak permanen:** maks 20 milestone, review minimum 60 detik,
   maksimum 90 hari, maks 10 split, tanpa fee, tanpa owner — diterima,
   atau deploy versi baru sebelum submit (alamat + statistik reset)?
6. **Review period default 72 jam**, deadline default +7/+14 hari —
   pertahankan?
7. **Data demo wallet sendiri** (9 agreement, delivery note lama
   example.com) dibiarkan sebagai bukti aktivitas, atau kontrak bersih
   baru? (Builder: biarkan, alamat verified + aktivitas rapi lebih kuat.)
8. **Pool faucet:** refill rutin berapa dan seberapa sering, mengingat
   bonus 0,1 butuh pool ≥0,1 dan faucet resmi hanya 0,05/24 jam?
9. **Backend kode email + Client ID:** dikerjakan sekarang, atau submit
   dulu dengan status jujur "belum aktif" di UI?
10. **Profil lokal** (tidak publik) diterima untuk v1, atau wajib profil
    on-chain/publik sebelum submit?
11. **Stack penyimpangan** (tanpa Hardhat/RainbowKit/OpenZeppelin/Framer)
    diterima permanen?
12. **Bahasa:** UI Inggris + ringkasan ID diterima, atau toggle penuh?

---

## 10. INVENTARIS FILE LENGKAP

Folder `~/workspace/forgepact/` ±159 MB termasuk node_modules + dist
(kode sumbernya kecil). Commit git terakhir:
`34d5a25 ForgePact accounts: Gmail sign-in flow, embedded wallet + seed
backup, edit profile, connect X/Gmail, X email-code integration points`
Riwayat: `7e91cb4` escrow awal → `62cd025` perbaikan pra-submit →
`bfb5204` suite → `34d5a25` akun. Working tree bersih dari secret
(di-grep; key/seed/token hanya di `~/workspace/.secrets/`).

```
forgepact/
  README.md                  246 baris  narasi, cara compile/run/test,
                                        verified contract, faucet, SECURITY
  SECURITY.md                110 baris  model keamanan + semua limitasi
  LICENSE                             MIT
  .env.example                        RPC, chain id, path key file
  .gitignore                          node_modules, dist, build*.json,
                                        .env, *.key, __pycache__
  LAPORAN-RINCIAN.md         808 baris  catatan proses bagian 1-11
  LAPORAN-FINAL-RINCI.md              file ini
  package.json                        solc 0.8.26, script compile
  contracts/                 2.089 baris total
    ForgePact.sol            388  escrow inti
    ForgeFaucet.sol          165  faucet + check-in
    ForgeDEX.sol             419  pair + factory + router
    ForgeLaunchpad.sol       179  launch token + launchpad
    ForgeEscrowV2.sol        371  ERC-20 + split + arbiter
    ForgeSuite.sol           444  invoice + retainer + NFT + reputasi
    ForgeToken.sol            54  FGE
    WzkLTC.sol                69  wrapped zkLTC
  frontend/                  ±5.100 baris kode (rincian bagian 4.2)
    dist/                             build produksi siap deploy
  deployments/
    liteforge.json                    escrow inti + deploy tx
    faucet.json                       faucet + deploy tx
    suite.json                        semua alamat suite + tx
    test-results.json                 29/30 + tx tes escrow
    test-results-suite.json           21/21 + tx tes suite
    *.abi.json (14 file)              ABI semua kontrak terpublikasi
  docs/
    architecture.md          119 baris
    auth-setup.md            108 baris  langkah Client ID + backend email
    submission-draft.md       41 baris  draf form hub (bagian 8.3)
    telegram-dm-draft.md      29 baris  draf DM @DrZuler siap copy-paste
  scripts/
    compile.js                42  solc-js viaIR, mandiri (npm install)
    chain.py                  79  helper RPC/signing
    deploy.py                 24  deploy escrow inti
    deploy_faucet.py          65
    deploy_suite.py          404  deploy + seed + tes suite
    seed_demo.py              48  agreement demo awal
    seed_activity.py          98  agreement demo realistis
    verify_suite.py          102  verifikasi source explorer
    screenshot.py             46
  test/
    e2e_test.py              185  suite live escrow inti
  screenshot*.png (12 file)         intro, drawer, swap, launchpad,
                                    dashboard, faucet, faucet-embedded,
                                    profile, agreement, landing, HP, HP-swap
  build*.json                        ABI+bytecode hasil compile (gitignore)
```

Screenshot kunci untuk analisis visual:
`screenshot-intro.png` (docs-entry), `screenshot-drawer.png` (menu garis
tiga), `screenshot-swap.png`, `screenshot-launchpad.png`,
`screenshot-dashboard.png`, `screenshot-faucet.png`,
`screenshot-profile.png`, `screenshot-hp.png`, `screenshot-hp-swap.png`.

---

## 11. LIMITASI & RISIKO KESELURUHAN (JUJUR)

1. **Belum diaudit** pihak independen. Semua kontrak testnet; zkLTC
   testnet tidak bernilai uang. Jangan pakai untuk dana mainnet.
2. **Belum ada pengguna luar.** Semua agreement, swap, launch, claim
   berasal dari wallet proyek/seller tes/embedded tes. Statistik adalah
   bukti fungsi, bukan bukti adopsi.
3. **URL interim kedaluwarsa 22 Des 2026** dan berubah tiap deploy.
   Tanpa GitHub Pages, link di form/bio akan mati.
4. **Pool faucet kecil (0,01)** — bonus streak 0,1 belum bisa dibayar
   sampai refill; bonus hari ke-7 belum teruji live.
5. **Token launchpad tanpa vetting** — creator bisa rug; DEX likuiditas
   tipis, price impact + impermanent loss besar.
6. **Arbiter dipercaya penuh; reputasi bisa wash;** escrow ERC-20 percaya
   tokennya (selain cek jumlah funding); delivery adalah klaim, bukan
   bukti kualitas; deadline mekanis.
7. **Embedded wallet risiko perangkat/browser;** lupa password + seed =
   hilang permanen. Profil lokal tidak publik. Connect X manual bukan
   bukti kriptografis; Gmail belum terverifikasi Google; login X kode
   email belum aktif tanpa backend user.
8. **Connect/signing wallet user sendiri belum pernah diuji** di
   perangkat user; yang terbukti: injected tanpa wallet merespons benar,
   embedded wallet transaksi nyata.
9. **Double-submit SapaDulu + ForgePact** bisa terbaca spam tanpa
   klarifikasi DM. Nama ForgePact berdekatan bunyi dengan Forge Anvil.
10. **Skala baca data** per-id + scan event 2.500 blok cukup untuk
    testnet, bukan ribuan agreement; tanpa notifikasi status.
11. **Tidak ada fee/owner** berarti tidak ada pendapatan protokol dan
    tidak ada yang bisa menyelamatkan dana bila user salah alamat/
    kehilangan key — positioning sekaligus risiko support.
12. Reward/airdrop LitVM untuk builder hub **tidak dijanjikan** di situs
    resmi; status reward UNCONFIRMED sejak awal. Nilai submit adalah
    listing + kredibilitas ekosistem, bukan janji bayaran.

---

*Akhir laporan. Belum ada submit ForgePact, Telegram/GitHub tidak disentuh
dalam penyusunan laporan ini. Keputusan berikutnya ada di bagian 9.2.*

---

## Addendum 15 Des 2026 malam — refokus alur utama + refill pool + aktivitas demo

Arahan user 21:05 WIB: modul pendukung (DEX & Liquidity, Token Launchpad,
Invoice & Retainer, Dispute & Split, Reputation & NFT, Wallet & Faucet)
tidak ditampilkan sebagai produk utama; reviewer difokuskan ke satu alur:
**Create agreement → Fund → Deliver → Approve → Release.**

1. **Landing/docs-entry direfokus.** Hero Intro + Landing memuat strip
   "The whole product, in one flow" (5 langkah). Section "How escrow
   works" menjadi tulang punggung 5 langkah bernomor dengan aktor tiap
   langkah (Buyer/Seller/Contract) + jaminan kontrak; claim/refund jadi
   kartu pengaman sekunder. Statistik live escrow tetap.
2. **Modul pendukung dibingkai ulang** dalam satu section "Supporting
   modules" yang jelas lebih kecil (daftar baris, bukan grid produk
   setara), tiap modul satu kalimat hubungan ke alur escrow + link masuk:
   DEX & Liquidity = likuiditas token pembayaran, tukar hasil escrow ke
   zkLTC; Launchpad = token launch bisa langsung membayar escrow;
   Invoice & Retainer = cara lain memulai pembayaran escrow; Dispute &
   Split = perlindungan saat buntu + rilis ke tim; Reputation & NFT =
   bukti kepercayaan dari agreement selesai; Wallet & Faucet = onboarding
   + zkLTC gratis mencoba alur. Copy konsisten di Intro, Landing,
   Documentation, README, draf submit hub, dan draf DM Telegram
   (klarifikasi SapaDulu tetap). Navigasi tidak berubah: escrow utama,
   drawer garis tiga untuk pendukung, X footer tetap. Tidak ada fitur
   dihapus, kontrak tidak diubah.
3. **URL publik baru:** https://indigo-rose-g2v97.ship.place/ (deploy
   ulang ship.page, kedaluwarsa 22 Des 2026 21:16 WIB; URL sebelumnya
   equal-purple-aduf1 versi sebelum refokus). Index + JS terverifikasi
   200 dari luar, copy alur baru ada di bundle live.
4. **Refill pool faucet:** 0,01 → **0,035 zkLTC** (seller 0,020 + buyer
   0,005; tx poolRefillSeller/poolRefillBuyer di
   deployments/activity-2026-12-15.json). Target ≥0,1 (satu bonus streak
   penuh) **belum tercapai**: total saldo wallet tes saat itu ±0,046 dan
   seller sudah klaim faucet resmi hari itu; klaim faucet resmi berikutnya
   butuh captcha/browser (0,05/24 jam/wallet). Rencana refill harian:
   klaim faucet resmi wallet proyek + seller tiap hari, pindahkan ke pool
   sampai ≥0,1, lalu jaga pool ≥0,1 sebelum streak user pertama selesai.
   Dana yang dipakai tercatat; sisa saldo akhir: buyer 0,0048, seller
   0,0041, designer 0,0065, agency 0,0015 zkLTC.
5. **Aktivitas demo lebih beragam** (36 tx, deployments/
   activity-2026-12-15.json; script scripts/refill_and_activity.py).
   Dua wallet demo baru (designer 0x272C8F7b0371e5626b058ead9800C84ec8bB2fE6,
   agency 0xF4Fad075c8a2D671FD5d6122Abe1a613286751B4; key di .secrets):
   brand identity agency→designer 2 milestone selesai penuh + sertifikat
   NFT; copywriting seller→buyer (peran ditukar) selesai; video editing
   buyer→designer milestone 1 rilis, milestone 2 delivered menunggu
   review (aktif); invoice designer dibayar agency masuk escrow lalu
   approve; retainer agency→designer periode 1 di-claim, periode 2 aktif;
   swap zkLTC→FGE dua wallet + add LP designer; launch Studio Token
   (STUDIO) + seed pool; check-in faucet designer + agency (tanpa claim,
   pool tidak dikuras demo sendiri). Agreement total **13**, escrow
   terkunci 0,0308 zkLTC. **Jujur: semua wallet tes/demo sendiri, bukan
   pengguna luar.**
6. Nama ForgePact vs Forge Anvil, URL interim, repo publik, double
   submit: tetap keputusan/tap user; draf DM + draf submit sudah menyebut
   alur utama + hubungan modul pendukung.

## Addendum 15 Des 2026 malam — repo publik + GitHub Pages

- Repo publik: https://github.com/ansharr24/forgepact (branch `main`,
  commit 5bdb863 + update URL permanen sesudahnya; bersih dari secret,
  node_modules/dist/.secrets tidak ikut).
- Website permanen: https://ansharr24.github.io/forgepact/ (GitHub
  Pages, branch `gh-pages`, build frontend final, asset path relatif
  untuk subpath /forgepact/). Terverifikasi terbuka dari luar: HTTP 200,
  JS/CSS 200, alur Create → Fund → Deliver → Approve → Release tampil
  di docs-entry. URL interim ship.page tidak lagi dipakai di README,
  draf submit, draf DM Telegram, dan auth-setup (origin Google/X
  Client ID sekarang https://ansharr24.github.io).
- Sisa tap user: Telegram join + DM @DrZuler, keputusan submit
  ForgePact, akun X @ForgePact, Google/X Client ID, backend kode
  email, refill pool faucet berkala.
