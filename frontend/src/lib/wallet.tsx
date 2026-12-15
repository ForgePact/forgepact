import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from 'react';
import { ethers } from 'ethers';
import { ABI, CHAIN, CONTRACT, FAUCET, FAUCET_ABI, readProvider } from './chain';
import {
  Profile, createEmbeddedWallet, decryptSeed, emptyProfile, encryptSeed,
  forgetKeystore, loadKeystore, loadProfile, saveKeystore, saveProfile,
  walletFromSeed,
} from './account';

export type WalletMode = 'injected' | 'embedded' | null;

type WalletState = {
  address: string | null;
  balance: bigint | null;
  chainOk: boolean;
  connecting: boolean;
  error: string | null;
  mode: WalletMode;
  profile: Profile;
  updateProfile: (p: Profile) => void;
  /** Opens the sign-in sheet (Gmail / embedded wallet / extension / X). */
  connect: () => void;
  authOpen: boolean;
  setAuthOpen: (open: boolean) => void;
  connectInjected: () => Promise<void>;
  disconnect: () => void;
  switchChain: () => Promise<void>;
  signerContract: () => Promise<ethers.Contract>;
  faucetContract: () => Promise<ethers.Contract>;
  contractFor: (address: string, abi: string[]) => Promise<ethers.Contract>;
  refreshBalance: () => Promise<void>;
  // Embedded wallet
  hasEmbedded: boolean;
  embeddedAddress: string | null;
  locked: boolean;
  createEmbedded: () => { seed: string; address: string };
  activateEmbedded: (seed: string, password: string) => Promise<string>;
  unlockEmbedded: (password: string) => Promise<string>;
  importSeed: (seed: string, password: string) => Promise<string>;
  revealSeed: (password: string) => Promise<string>;
  lockEmbedded: () => void;
  forgetEmbedded: () => void;
};

const Ctx = createContext<WalletState>(null as unknown as WalletState);
export const useWallet = () => useContext(Ctx);

declare global {
  interface Window { ethereum?: ethers.Eip1193Provider & { on?: (e: string, f: (...a: unknown[]) => void) => void } }
}

const AUTO_LOCK_MS = 15 * 60 * 1000;

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [chainOk, setChainOk] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<WalletMode>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [profile, setProfileState] = useState<Profile>(emptyProfile());
  const [keystore, setKeystore] = useState(loadKeystore);
  const embeddedKey = useRef<string | null>(null); // private key, memory only
  const lockTimer = useRef<number | undefined>(undefined);

  const refreshBalance = useCallback(async () => {
    if (!address) return;
    try { setBalance(await readProvider.getBalance(address)); } catch { /* keep old */ }
  }, [address]);

  useEffect(() => { refreshBalance(); }, [refreshBalance]);
  useEffect(() => { setProfileState(loadProfile(address)); }, [address]);

  const updateProfile = useCallback((p: Profile) => {
    setProfileState(p);
    if (address) saveProfile(address, p);
  }, [address]);

  const checkChain = useCallback(async () => {
    if (!window.ethereum) return false;
    const id = await window.ethereum.request({ method: 'eth_chainId' });
    const ok = parseInt(id as string, 16) === CHAIN.id;
    setChainOk(ok);
    return ok;
  }, []);

  const switchChain = useCallback(async () => {
    if (mode === 'embedded') { setChainOk(true); return; }
    if (!window.ethereum) return;
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: CHAIN.idHex }],
      });
    } catch (e: unknown) {
      const code = (e as { code?: number }).code;
      if (code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: CHAIN.idHex,
            chainName: CHAIN.name,
            nativeCurrency: { name: 'zkLTC', symbol: CHAIN.symbol, decimals: 18 },
            rpcUrls: [CHAIN.rpc],
            blockExplorerUrls: [CHAIN.explorer],
          }],
        });
      } else {
        throw e;
      }
    }
    await checkChain();
  }, [checkChain, mode]);

  const connectInjected = useCallback(async () => {
    setError(null);
    if (!window.ethereum) {
      throw new Error('No EVM wallet found. Install MetaMask or Rabby, or use a ForgePact account below.');
    }
    setConnecting(true);
    try {
      const accounts = (await window.ethereum.request({
        method: 'eth_requestAccounts',
      })) as string[];
      if (accounts.length === 0) throw new Error('No account returned by wallet.');
      embeddedKey.current = null;
      setMode('injected');
      setAddress(ethers.getAddress(accounts[0]));
      const ok = await checkChain();
      if (!ok) await switchChain();
    } catch (e: unknown) {
      const msg = (e as { message?: string }).message ?? 'Connection failed.';
      const friendly = msg.includes('rejected') ? 'Connection request rejected in wallet.' : msg;
      setError(friendly);
      throw new Error(friendly);
    } finally {
      setConnecting(false);
    }
  }, [checkChain, switchChain]);

  const lockEmbedded = useCallback(() => {
    embeddedKey.current = null;
    window.clearTimeout(lockTimer.current);
    if (mode === 'embedded') {
      setAddress(null);
      setBalance(null);
      setChainOk(false);
      setMode(null);
    }
  }, [mode]);

  const armAutoLock = useCallback(() => {
    window.clearTimeout(lockTimer.current);
    lockTimer.current = window.setTimeout(() => {
      // Auto-lock after inactivity: drop the key and the session.
      embeddedKey.current = null;
      setAddress(null);
      setBalance(null);
      setChainOk(false);
      setMode(null);
    }, AUTO_LOCK_MS);
  }, []);

  const activateWithKey = useCallback((addr: string, privateKey: string) => {
    embeddedKey.current = privateKey;
    setMode('embedded');
    setAddress(ethers.getAddress(addr));
    setChainOk(true); // embedded wallet always talks to LiteForge RPC directly
    setError(null);
    armAutoLock();
  }, [armAutoLock]);

  const createEmbedded = useCallback(() => createEmbeddedWallet(), []);

  const activateEmbedded = useCallback(async (seed: string, password: string) => {
    const { address: addr, privateKey } = walletFromSeed(seed);
    const ks = await encryptSeed(seed.trim().toLowerCase().replace(/\s+/g, ' '), password, addr);
    saveKeystore(ks);
    setKeystore(ks);
    activateWithKey(addr, privateKey);
    return addr;
  }, [activateWithKey]);

  const unlockEmbedded = useCallback(async (password: string) => {
    const ks = loadKeystore();
    if (!ks) throw new Error('No ForgePact account on this device yet.');
    let seed: string;
    try {
      seed = await decryptSeed(ks, password);
    } catch {
      throw new Error('Wrong password for this device wallet.');
    }
    const { address: addr, privateKey } = walletFromSeed(seed);
    activateWithKey(addr, privateKey);
    return addr;
  }, [activateWithKey]);

  const importSeed = useCallback(async (seed: string, password: string) => {
    return activateEmbedded(seed, password);
  }, [activateEmbedded]);

  const revealSeed = useCallback(async (password: string) => {
    const ks = loadKeystore();
    if (!ks) throw new Error('No ForgePact account on this device.');
    try {
      return await decryptSeed(ks, password);
    } catch {
      throw new Error('Wrong password.');
    }
  }, []);

  const forgetEmbedded = useCallback(() => {
    forgetKeystore();
    setKeystore(null);
    lockEmbedded();
  }, [lockEmbedded]);

  const disconnect = useCallback(() => {
    if (mode === 'embedded') lockEmbedded();
    setAddress(null);
    setBalance(null);
    setChainOk(false);
    setMode(null);
  }, [mode, lockEmbedded]);

  useEffect(() => {
    if (!window.ethereum?.on) return;
    const onAccounts = (...args: unknown[]) => {
      if (mode !== 'injected') return;
      const accounts = args[0] as string[];
      setAddress(accounts.length ? ethers.getAddress(accounts[0]) : null);
    };
    const onChain = () => { if (mode === 'injected') checkChain(); };
    window.ethereum.on('accountsChanged', onAccounts);
    window.ethereum.on('chainChanged', onChain);
  }, [checkChain, mode]);

  const getSigner = useCallback(async (): Promise<ethers.Signer> => {
    if (mode === 'embedded') {
      if (!embeddedKey.current) {
        setAuthOpen(true);
        throw new Error('Your ForgePact account is locked. Unlock it to sign.');
      }
      armAutoLock();
      return new ethers.Wallet(embeddedKey.current, readProvider);
    }
    if (!window.ethereum) throw new Error('No wallet connected.');
    const provider = new ethers.BrowserProvider(window.ethereum);
    return provider.getSigner();
  }, [mode, armAutoLock]);

  const signerContract = useCallback(async () =>
    new ethers.Contract(CONTRACT, ABI, await getSigner()), [getSigner]);
  const faucetContract = useCallback(async () =>
    new ethers.Contract(FAUCET, FAUCET_ABI, await getSigner()), [getSigner]);
  const contractFor = useCallback(async (addr: string, abi: string[]) =>
    new ethers.Contract(addr, abi, await getSigner()), [getSigner]);

  return (
    <Ctx.Provider value={{
      address, balance, chainOk, connecting, error, mode, profile, updateProfile,
      connect: () => setAuthOpen(true),
      authOpen, setAuthOpen,
      connectInjected, disconnect, switchChain,
      signerContract, faucetContract, contractFor, refreshBalance,
      hasEmbedded: !!keystore,
      embeddedAddress: keystore?.address ?? null,
      locked: !!keystore && mode !== 'embedded',
      createEmbedded, activateEmbedded, unlockEmbedded, importSeed,
      revealSeed, lockEmbedded, forgetEmbedded,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export type TxState =
  | { phase: 'idle' }
  | { phase: 'signing'; label: string }
  | { phase: 'pending'; label: string; hash: string }
  | { phase: 'done'; label: string; hash: string }
  | { phase: 'error'; label: string; message: string };

export function friendlyError(e: unknown): string {
  const err = e as { code?: string | number; reason?: string; message?: string; shortMessage?: string };
  if (err.code === 'ACTION_REJECTED' || err.code === 4001) return 'Transaction rejected in wallet.';
  if (err.reason) return `Contract reverted: ${err.reason}`;
  const msg = err.shortMessage ?? err.message ?? 'Transaction failed.';
  if (/insufficient funds/i.test(msg)) return 'Insufficient zkLTC for amount + gas. Get testnet zkLTC from the faucet.';
  return msg.length > 220 ? msg.slice(0, 220) + '…' : msg;
}

/** Run a contract call with signing -> pending -> done/error TxState. */
export async function runTx(
  setTx: (t: TxState) => void,
  label: string,
  fn: () => Promise<ethers.ContractTransactionResponse>,
  onDone?: () => void,
): Promise<boolean> {
  setTx({ phase: 'signing', label });
  try {
    const sent = await fn();
    setTx({ phase: 'pending', label, hash: sent.hash });
    await sent.wait();
    setTx({ phase: 'done', label, hash: sent.hash });
    onDone?.();
    return true;
  } catch (e) {
    setTx({ phase: 'error', label, message: friendlyError(e) });
    return false;
  }
}
