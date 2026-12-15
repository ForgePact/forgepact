import { ethers } from 'ethers';

export const CHAIN = {
  id: 4441,
  idHex: '0x1159',
  name: 'LitVM LiteForge Testnet',
  rpc: 'https://rpc.testnet.liteforge.zeeve.net/',
  explorer: 'https://explorer.testnet.liteforge.zeeve.net',
  faucet: 'https://faucet.testnet.liteforge.zeeve.net/',
  symbol: 'zkLTC',
};

// Official X profile. The account is being created by the project owner;
// if the final username differs, change this one constant and rebuild.
export const X_PROFILE = 'https://x.com/ForgePact';

export const CONTRACT = '0x8919da4cc9236db3a95c2f6c49ae6d001b7aa8b1';
export const DEPLOY_BLOCK = 81470375;
export const FAUCET = '0x2a6928a55187ae666e348fd60407465a1b3343cf';
export const FAUCET_ABI = [
  'function claimFaucet()',
  'function checkIn()',
  'function claimStreakBonus()',
  'function fundPool() payable',
  'function poolBalance() view returns (uint256)',
  'function userState(address who) view returns (uint64 lastClaimAt,uint64 nextClaimAt,uint64 lastCheckInAt,uint64 nextCheckInAt,uint32 streak,uint32 totalCheckIns,uint32 points,uint256 totalClaimed,bool bonusReady)',
  'event FaucetClaimed(address indexed user,uint256 amount,uint64 nextClaimAt)',
  'event CheckedIn(address indexed user,uint32 streak,uint32 points,uint64 nextCheckInAt)',
  'event StreakBonusClaimed(address indexed user,uint256 amount)',
];

export const ABI = [
  'function createAgreement(address seller,string title,string description,string[] milestoneTitles,uint256[] amounts,uint64[] deadlines,uint64[] reviewPeriods) returns (uint256)',
  'function fundAgreement(uint256 id) payable',
  'function cancelAgreement(uint256 id)',
  'function markDelivered(uint256 id,uint256 index,string note)',
  'function approveMilestone(uint256 id,uint256 index)',
  'function claimMilestone(uint256 id,uint256 index)',
  'function refundMilestone(uint256 id,uint256 index)',
  'function withdraw() returns (uint256)',
  'function withdrawable(address) view returns (uint256)',
  'function agreementCount() view returns (uint256)',
  'function getAgreement(uint256 id) view returns (address buyer,address seller,string title,string description,uint256 totalAmount,uint64 createdAt,uint8 status,uint256 milestoneCount)',
  'function getMilestones(uint256 id) view returns (string[] titles,uint256[] amounts,uint64[] deadlines,uint64[] reviewPeriods,uint64[] deliveredAts,uint8[] states,string[] notes)',
  'function getUserAgreements(address user) view returns (uint256[] asBuyer,uint256[] asSeller)',
  'function stats() view returns (uint256 agreements,uint256 active,uint256 volume,uint256 released,uint256 refunded,uint256 completedMilestones)',
  'function totalEscrowed() view returns (uint256)',
  'event AgreementCreated(uint256 indexed id,address indexed buyer,address indexed seller,string title,uint256 totalAmount,uint256 milestoneCount)',
  'event AgreementFunded(uint256 indexed id,address indexed buyer,uint256 amount)',
  'event AgreementCancelled(uint256 indexed id)',
  'event MilestoneDelivered(uint256 indexed id,uint256 indexed milestone,string note)',
  'event MilestoneApproved(uint256 indexed id,uint256 indexed milestone,uint256 amount)',
  'event MilestoneClaimed(uint256 indexed id,uint256 indexed milestone,uint256 amount)',
  'event MilestoneRefunded(uint256 indexed id,uint256 indexed milestone,uint256 amount)',
  'event Withdrawal(address indexed user,uint256 amount)',
];

export const readProvider = new ethers.JsonRpcProvider(CHAIN.rpc, CHAIN.id, {
  staticNetwork: true,
});

export function readContract() {
  return new ethers.Contract(CONTRACT, ABI, readProvider);
}

export function readFaucet() {
  return new ethers.Contract(FAUCET, FAUCET_ABI, readProvider);
}

export type Milestone = {
  title: string;
  amount: bigint;
  deadline: number;
  reviewPeriod: number;
  deliveredAt: number;
  state: number; // 0 pending 1 delivered 2 released 3 refunded
  note: string;
};

export type Agreement = {
  id: number;
  buyer: string;
  seller: string;
  title: string;
  description: string;
  totalAmount: bigint;
  createdAt: number;
  status: number; // 0 created 1 active 2 completed 3 closed 4 cancelled
  milestones: Milestone[];
};

export const MILESTONE_STATES = ['Pending', 'Delivered', 'Released', 'Refunded'];
export const AGREEMENT_STATES = ['Awaiting funding', 'Active', 'Completed', 'Closed', 'Cancelled'];

export async function fetchAgreement(id: number): Promise<Agreement> {
  const c = readContract();
  const [a, m] = await Promise.all([c.getAgreement(id), c.getMilestones(id)]);
  const milestones: Milestone[] = m.titles.map((title: string, i: number) => ({
    title,
    amount: m.amounts[i],
    deadline: Number(m.deadlines[i]),
    reviewPeriod: Number(m.reviewPeriods[i]),
    deliveredAt: Number(m.deliveredAts[i]),
    state: Number(m.states[i]),
    note: m.notes[i],
  }));
  return {
    id,
    buyer: a.buyer,
    seller: a.seller,
    title: a.title,
    description: a.description,
    totalAmount: a.totalAmount,
    createdAt: Number(a.createdAt),
    status: Number(a.status),
    milestones,
  };
}

export async function fetchStats() {
  const c = readContract();
  const [s, escrowed] = await Promise.all([c.stats(), c.totalEscrowed()]);
  return {
    agreements: Number(s.agreements),
    active: Number(s.active),
    volume: s.volume as bigint,
    released: s.released as bigint,
    refunded: s.refunded as bigint,
    completedMilestones: Number(s.completedMilestones),
    escrowed: escrowed as bigint,
  };
}

export type ChainEvent = {
  kind: string;
  agreementId: number | null;
  milestone: number | null;
  amount: bigint | null;
  actor: string | null;
  txHash: string;
  blockNumber: number;
  timestamp: number;
};

const EVENT_KINDS: Record<string, string> = {
  AgreementCreated: 'Agreement created',
  AgreementFunded: 'Escrow funded',
  AgreementCancelled: 'Agreement cancelled',
  MilestoneDelivered: 'Milestone delivered',
  MilestoneApproved: 'Milestone approved',
  MilestoneClaimed: 'Milestone claimed',
  MilestoneRefunded: 'Milestone refunded',
  Withdrawal: 'Withdrawal',
};

export async function fetchEvents(limit = 60): Promise<ChainEvent[]> {
  const c = readContract();
  void c;
  const latest = await readProvider.getBlockNumber();
  // RPC caps eth_getLogs at 3000 blocks; scan backwards from the tip in
  // 2500-block chunks until enough events are collected.
  const logs: ethers.Log[] = [];
  for (let to = latest; to >= DEPLOY_BLOCK && logs.length < limit * 2; to -= 2500) {
    const from = Math.max(DEPLOY_BLOCK, to - 2499);
    const chunk = await readProvider.getLogs({
      address: CONTRACT,
      fromBlock: from,
      toBlock: to,
    });
    logs.unshift(...chunk);
    if (from === DEPLOY_BLOCK) break;
  }
  const iface = new ethers.Interface(ABI);
  const recent = logs.slice(-limit).reverse();
  const blockTimes = new Map<number, number>();
  const events: ChainEvent[] = [];
  for (const log of recent) {
    let parsed: ethers.LogDescription | null = null;
    try { parsed = iface.parseLog(log); } catch { continue; }
    if (!parsed) continue;
    if (!blockTimes.has(log.blockNumber)) {
      const block = await readProvider.getBlock(log.blockNumber);
      blockTimes.set(log.blockNumber, block ? block.timestamp : 0);
    }
    const args = parsed.args;
    events.push({
      kind: EVENT_KINDS[parsed.name] ?? parsed.name,
      agreementId: args.id !== undefined ? Number(args.id) : null,
      milestone: args.milestone !== undefined ? Number(args.milestone) : null,
      amount: args.amount !== undefined ? (args.amount as bigint) : null,
      actor: (args.buyer as string) ?? (args.user as string) ?? null,
      txHash: log.transactionHash,
      blockNumber: log.blockNumber,
      timestamp: blockTimes.get(log.blockNumber) ?? 0,
    });
  }
  return events;
}

// ---------- formatting ----------

export function fmtZk(wei: bigint, digits = 4): string {
  const v = Number(ethers.formatEther(wei));
  if (v === 0) return '0';
  if (v < 0.0001) return v.toFixed(6);
  return v.toLocaleString('en-US', { maximumFractionDigits: digits });
}

export function shortAddr(addr: string): string {
  return addr.slice(0, 6) + '…' + addr.slice(-4);
}

export function fmtDate(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export function fmtDateTime(ts: number): string {
  return new Date(ts * 1000).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

export function timeLeft(ts: number): string {
  const diff = ts - Math.floor(Date.now() / 1000);
  if (diff <= 0) return 'passed';
  const d = Math.floor(diff / 86400);
  const h = Math.floor((diff % 86400) / 3600);
  const m = Math.floor((diff % 3600) / 60);
  if (d > 0) return `${d}d ${h}h left`;
  if (h > 0) return `${h}h ${m}m left`;
  return `${m}m left`;
}

export function reviewLabel(seconds: number): string {
  if (seconds < 3600) return `${Math.round(seconds / 60)} min review`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h review`;
  return `${Math.round(seconds / 86400)}d review`;
}

export function explorerTx(hash: string): string {
  return `${CHAIN.explorer}/tx/${hash}`;
}
export function explorerAddr(addr: string): string {
  return `${CHAIN.explorer}/address/${addr}`;
}
