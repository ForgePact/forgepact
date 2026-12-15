import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { ABI, CHAIN, CONTRACT, FAUCET, FAUCET_ABI, readProvider } from './chain';

type WalletState = {
  address: string | null;
  balance: bigint | null;
  chainOk: boolean;
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchChain: () => Promise<void>;
  signerContract: () => Promise<ethers.Contract>;
  faucetContract: () => Promise<ethers.Contract>;
  contractFor: (address: string, abi: string[]) => Promise<ethers.Contract>;
  refreshBalance: () => Promise<void>;
};

const Ctx = createContext<WalletState>(null as unknown as WalletState);
export const useWallet = () => useContext(Ctx);

declare global {
  interface Window { ethereum?: ethers.Eip1193Provider & { on?: (e: string, f: (...a: unknown[]) => void) => void } }
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [chainOk, setChainOk] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshBalance = useCallback(async () => {
    if (!address) return;
    try { setBalance(await readProvider.getBalance(address)); } catch { /* keep old */ }
  }, [address]);

  useEffect(() => { refreshBalance(); }, [refreshBalance]);

  const checkChain = useCallback(async () => {
    if (!window.ethereum) return false;
    const id = await window.ethereum.request({ method: 'eth_chainId' });
    const ok = parseInt(id as string, 16) === CHAIN.id;
    setChainOk(ok);
    return ok;
  }, []);

  const switchChain = useCallback(async () => {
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
  }, [checkChain]);

  const connect = useCallback(async () => {
    setError(null);
    if (!window.ethereum) {
      setError('No EVM wallet found. Install MetaMask or Rabby, then reload.');
      return;
    }
    setConnecting(true);
    try {
      const accounts = (await window.ethereum.request({
        method: 'eth_requestAccounts',
      })) as string[];
      if (accounts.length === 0) throw new Error('No account returned by wallet.');
      setAddress(ethers.getAddress(accounts[0]));
      const ok = await checkChain();
      if (!ok) await switchChain();
    } catch (e: unknown) {
      const msg = (e as { message?: string }).message ?? 'Connection failed.';
      setError(msg.includes('rejected') ? 'Connection request rejected in wallet.' : msg);
    } finally {
      setConnecting(false);
    }
  }, [checkChain, switchChain]);

  const disconnect = useCallback(() => {
    setAddress(null);
    setBalance(null);
    setChainOk(false);
  }, []);

  useEffect(() => {
    if (!window.ethereum?.on) return;
    const onAccounts = (...args: unknown[]) => {
      const accounts = args[0] as string[];
      setAddress(accounts.length ? ethers.getAddress(accounts[0]) : null);
    };
    const onChain = () => { checkChain(); };
    window.ethereum.on('accountsChanged', onAccounts);
    window.ethereum.on('chainChanged', onChain);
  }, [checkChain]);

  const signerContract = useCallback(async () => {
    if (!window.ethereum) throw new Error('No wallet connected.');
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    return new ethers.Contract(CONTRACT, ABI, signer);
  }, []);

  const faucetContract = useCallback(async () => {
    if (!window.ethereum) throw new Error('No wallet connected.');
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    return new ethers.Contract(FAUCET, FAUCET_ABI, signer);
  }, []);

  const contractFor = useCallback(async (address: string, abi: string[]) => {
    if (!window.ethereum) throw new Error('No wallet connected.');
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    return new ethers.Contract(address, abi, signer);
  }, []);

  return (
    <Ctx.Provider value={{
      address, balance, chainOk, connecting, error,
      connect, disconnect, switchChain, signerContract, faucetContract, contractFor, refreshBalance,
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
