import { ethers } from 'ethers';
import { readProvider } from './chain';

// Suite contracts on LitVM LiteForge (chain 4441), deployed 15 Dec 2026.
// Escrow stays the flagship; these are the companion modules.
export const SUITE = {
  forgeToken: '0x52f3808b21729f85659ecc8024ebd1790078a52b',
  wzkltc: '0x281f2511e38f70b08e784264e4cf65373f87de7b',
  factory: '0xc8ba16f396f4811071d5c9803012175acfe46235',
  router: '0x98e754ed606a34012bbe4d1647eb02de44e5c882',
  launchpad: '0x600aa9efe8897acebcb3b9967ca0c093f6368c53',
  escrowV2: '0x42aa2cc1520d2fd1e135b5190287b439f5f0205c',
  invoice: '0xa5d224ed7888a266aafc271422fd17097a4eb32a',
  retainer: '0x08924511ae6bc1ff7b3a63314dc56d0accb9c32e',
  certificate: '0x2ae5f120ef0472354ac411799edb05c37eb84f29',
  reputation: '0xf9ca6cb6c9184df83d775af1d475df1578d6f242',
};

export const ERC20_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address,address) view returns (uint256)',
  'function approve(address,uint256) returns (bool)',
  'function transfer(address,uint256) returns (bool)',
];

export const FACTORY_ABI = [
  'function getPair(address,address) view returns (address)',
  'function allPairs(uint256) view returns (address)',
  'function allPairsLength() view returns (uint256)',
  'function createPair(address,address) returns (address)',
  'event PairCreated(address indexed token0,address indexed token1,address pair,uint256 pairCount)',
];

export const PAIR_ABI = [
  'function token0() view returns (address)',
  'function token1() view returns (address)',
  'function getReserves() view returns (uint112,uint112,uint32)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address,address) view returns (uint256)',
  'function approve(address,uint256) returns (bool)',
];

export const ROUTER_ABI = [
  'function getAmountsOut(uint256,address[]) view returns (uint256[])',
  'function quote(uint256,uint256,uint256) pure returns (uint256)',
  'function addLiquidity(address,address,uint256,uint256,uint256,uint256,address,uint256) returns (uint256,uint256,uint256)',
  'function addLiquidityETH(address,uint256,uint256,uint256,address,uint256) payable returns (uint256,uint256,uint256)',
  'function removeLiquidity(address,address,uint256,uint256,uint256,address,uint256) returns (uint256,uint256)',
  'function removeLiquidityETH(address,uint256,uint256,uint256,address,uint256) returns (uint256,uint256)',
  'function swapExactTokensForTokens(uint256,uint256,address[],address,uint256) returns (uint256[])',
  'function swapExactETHForTokens(uint256,address[],address,uint256) payable returns (uint256[])',
  'function swapExactTokensForETH(uint256,uint256,address[],address,uint256) returns (uint256[])',
];

export const LAUNCHPAD_ABI = [
  'function launchCount() view returns (uint256)',
  'function getLaunch(uint256) view returns (tuple(address token,address creator,string name,string symbol,uint256 supply,string description,address pair,uint64 createdAt))',
  'function launch(string,string,uint256,string) returns (uint256,address)',
  'function launchAndSeed(string,string,uint256,string,uint256) payable returns (uint256,address,address)',
  'event TokenLaunched(uint256 indexed id,address indexed token,address indexed creator,string name,string symbol,uint256 supply,address pair)',
];

export const ESCROW2_ABI = [
  'function createAgreement(address,address,address,string,string,string[],uint256[],uint64[],uint64[],address[],uint16[]) returns (uint256)',
  'function fundAgreement(uint256) payable',
  'function cancelAgreement(uint256)',
  'function markDelivered(uint256,uint256,string)',
  'function approveMilestone(uint256,uint256)',
  'function claimMilestone(uint256,uint256)',
  'function refundMilestone(uint256,uint256)',
  'function openDispute(uint256,uint256)',
  'function resolveDispute(uint256,uint256,bool)',
  'function withdraw() returns (uint256)',
  'function withdrawToken(address) returns (uint256)',
  'function withdrawableNative(address) view returns (uint256)',
  'function withdrawableToken(address,address) view returns (uint256)',
  'function agreementCount() view returns (uint256)',
  'function getAgreement(uint256) view returns (address buyer,address seller,address token,address arbiter,string title,string description,uint256 totalAmount,uint64 createdAt,uint8 status,uint256 milestoneCount)',
  'function getMilestones(uint256) view returns (string[] titles,uint256[] amounts,uint64[] deadlines,uint64[] reviewPeriods,uint64[] deliveredAts,uint8[] states,string[] notes)',
  'function getSplits(uint256) view returns (address[] recipients,uint16[] bps)',
  'function getUserAgreements(address) view returns (uint256[] asBuyer,uint256[] asSeller)',
  'function stats() view returns (uint256 agreements,uint256 active,uint256 completed,uint256 opened,uint256 resolved)',
];

export const INVOICE_ABI = [
  'function invoiceCount() view returns (uint256)',
  'function getInvoice(uint256) view returns (tuple(address seller,string title,string description,uint256 amount,uint64 deadline,uint64 reviewPeriod,uint64 createdAt,address payer,uint256 agreementId,bool paid,bool cancelled))',
  'function invoicesOf(address) view returns (uint256[])',
  'function createInvoice(string,string,uint256,uint64,uint64) returns (uint256)',
  'function cancelInvoice(uint256)',
  'function payInvoice(uint256) payable returns (uint256)',
  'function approveInvoice(uint256)',
  'function refundInvoice(uint256)',
  'function withdrawRefund(uint256) returns (uint256)',
];

export const RETAINER_ABI = [
  'function retainerCount() view returns (uint256)',
  'function getRetainer(uint256) view returns (tuple(address buyer,address seller,string title,uint256 amountPerPeriod,uint64 periodSeconds,uint32 periods,uint32 claimed,uint64 startAt,bool cancelled,uint32 claimableCap))',
  'function retainersOf(address) view returns (uint256[] asBuyer,uint256[] asSeller)',
  'function duePeriods(uint256) view returns (uint32)',
  'function withdrawable(address) view returns (uint256)',
  'function createRetainer(address,string,uint256,uint64,uint32) payable returns (uint256)',
  'function claim(uint256) returns (uint256)',
  'function cancel(uint256)',
  'function withdraw() returns (uint256)',
];

export const CERT_ABI = [
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
  'function ownerOf(uint256) view returns (address)',
  'function agreementOf(uint256) view returns (uint256)',
  'function mintedFor(uint256,address) view returns (bool)',
  'function mintCertificate(uint256) returns (uint256)',
  'function tokenURI(uint256) view returns (string)',
];

export const REP_ABI = [
  'function score(address) view returns (uint256 reputation,uint256 completedAsSeller,uint256 releasedAsSeller,uint256 refundedAsSeller,uint256 releasedAsBuyer,uint256 agreementsAsBuyer,uint256 agreementsAsSeller,uint256 volumeAsSeller)',
];

export function readSuite(address: string, abi: string[]) {
  return new ethers.Contract(address, abi, readProvider);
}

export type TokenInfo = {
  address: string; // 'native' for zkLTC
  symbol: string;
  name: string;
  decimals: number;
  native?: boolean;
};

export const NATIVE_TOKEN: TokenInfo = {
  address: 'native', symbol: 'zkLTC', name: 'Litecoin (testnet)', decimals: 18, native: true,
};

export type Launch = {
  id: number;
  token: string;
  creator: string;
  name: string;
  symbol: string;
  supply: bigint;
  description: string;
  pair: string;
  createdAt: number;
};

export async function fetchLaunches(): Promise<Launch[]> {
  const c = readSuite(SUITE.launchpad, LAUNCHPAD_ABI);
  const count = Number(await c.launchCount());
  const out: Launch[] = [];
  for (let i = 0; i < count; i++) {
    const l = await c.getLaunch(i);
    let pair: string = l.pair;
    if (pair === ethers.ZeroAddress) {
      // Plain launches record no pair; a pool may have been seeded later
      // through the guided flow — resolve it from the factory.
      try {
        pair = await readSuite(SUITE.factory, FACTORY_ABI).getPair(l.token, SUITE.wzkltc);
      } catch { /* keep zero */ }
    }
    out.push({
      id: i, token: l.token, creator: l.creator, name: l.name, symbol: l.symbol,
      supply: l.supply, description: l.description, pair,
      createdAt: Number(l.createdAt),
    });
  }
  return out.reverse();
}

/** Tokens selectable in Swap/Liquidity/Escrow: native, FGE, WzkLTC, launches. */
export async function fetchTokenList(): Promise<TokenInfo[]> {
  const base: TokenInfo[] = [
    NATIVE_TOKEN,
    { address: SUITE.forgeToken, symbol: 'FGE', name: 'Forge Token', decimals: 18 },
    { address: SUITE.wzkltc, symbol: 'WzkLTC', name: 'Wrapped zkLTC', decimals: 18 },
  ];
  try {
    const launches = await fetchLaunches();
    for (const l of launches) {
      base.push({ address: l.token, symbol: l.symbol, name: l.name, decimals: 18 });
    }
  } catch { /* launchpad read is best-effort */ }
  return base;
}

export type PairInfo = {
  pair: string;
  token0: string;
  token1: string;
  symbol0: string;
  symbol1: string;
  reserve0: bigint;
  reserve1: bigint;
  totalSupply: bigint;
};

async function symbolOf(addr: string): Promise<string> {
  if (addr.toLowerCase() === SUITE.wzkltc.toLowerCase()) return 'WzkLTC';
  if (addr.toLowerCase() === SUITE.forgeToken.toLowerCase()) return 'FGE';
  try {
    return await readSuite(addr, ERC20_ABI).symbol();
  } catch {
    return addr.slice(0, 6) + '…';
  }
}

export async function fetchPairs(): Promise<PairInfo[]> {
  const factory = readSuite(SUITE.factory, FACTORY_ABI);
  const count = Number(await factory.allPairsLength());
  const pairs: PairInfo[] = [];
  for (let i = 0; i < count; i++) {
    const pairAddr: string = await factory.allPairs(i);
    const p = readSuite(pairAddr, PAIR_ABI);
    const [token0, token1, reserves, totalSupply] = await Promise.all([
      p.token0(), p.token1(), p.getReserves(), p.totalSupply(),
    ]);
    const [symbol0, symbol1] = await Promise.all([symbolOf(token0), symbolOf(token1)]);
    pairs.push({
      pair: pairAddr, token0, token1, symbol0, symbol1,
      reserve0: reserves[0], reserve1: reserves[1], totalSupply,
    });
  }
  return pairs;
}

export function fmtToken(wei: bigint, digits = 6): string {
  const v = Number(ethers.formatEther(wei));
  if (v === 0) return '0';
  if (v < 0.000001) return v.toExponential(2);
  return v.toLocaleString('en-US', { maximumFractionDigits: digits });
}

export function parseAmount(s: string): bigint | null {
  try {
    if (!s.trim()) return null;
    const v = ethers.parseEther(s.trim());
    return v > 0n ? v : null;
  } catch {
    return null;
  }
}
