import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, CheckCircle2, Download, KeyRound, Loader2,
  Lock, Mail, ShieldAlert, Wallet, X,
} from 'lucide-react';
import { useWallet } from '../lib/wallet';
import { shortAddr } from '../lib/chain';
import {
  EMAIL_CODE_API, GOOGLE_CLIENT_ID, emailCodeConfigured, googleConfigured,
} from '../lib/authConfig';
import { downloadJson, loadKeystore, loadProfile, saveProfile } from '../lib/account';
import { XIcon } from './ui';

type View = 'menu' | 'gmail' | 'create' | 'backup' | 'import' | 'unlock' | 'xlogin';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (o: object) => void;
          renderButton: (el: HTMLElement, o: object) => void;
        };
      };
    };
  }
}

function decodeJwtEmail(token: string): { email: string; name?: string } | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.email ? { email: payload.email, name: payload.name } : null;
  } catch { return null; }
}

export default function AuthModal() {
  const w = useWallet();
  const [view, setView] = useState<View>('menu');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [pendingGmail, setPendingGmail] = useState<{ email: string; status: 'local' | 'oauth' } | null>(null);
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [seed, setSeed] = useState('');
  const [seedAddr, setSeedAddr] = useState('');
  const [importText, setImportText] = useState('');
  const [ack, setAck] = useState(false);
  const [confirmWords, setConfirmWords] = useState<Record<number, string>>({});
  const [xHandle, setXHandle] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const googleBtn = useRef<HTMLDivElement>(null);

  const confirmIdx = useMemo(() => {
    if (!seed) return [];
    const words = seed.split(' ');
    const picks = new Set<number>();
    while (picks.size < 3) picks.add(Math.floor(Math.random() * words.length));
    return [...picks].sort((a, b) => a - b);
  }, [seed]);

  useEffect(() => {
    if (w.authOpen) {
      setView(w.hasEmbedded && !w.address ? 'unlock' : 'menu');
      setErr(null); setPassword(''); setPassword2(''); setSeed(''); setAck(false);
      setConfirmWords({}); setCode(''); setCodeSent(false);
    }
  }, [w.authOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Real Google sign-in, only when the owner has configured a client ID.
  useEffect(() => {
    if (!w.authOpen || view !== 'gmail' || !googleConfigured) return;
    const render = () => {
      if (!window.google || !googleBtn.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (resp: { credential: string }) => {
          const info = decodeJwtEmail(resp.credential);
          if (!info) { setErr('Google did not return an email address.'); return; }
          setPendingGmail({ email: info.email, status: 'oauth' });
          setView(w.hasEmbedded ? 'unlock' : 'create');
        },
      });
      googleBtn.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtn.current,
        { theme: 'filled_black', size: 'large', width: 320, text: 'continue_with' });
    };
    if (window.google) { render(); return; }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = render;
    document.head.appendChild(s);
  }, [w.authOpen, view, w.hasEmbedded]);

  if (!w.authOpen) return null;

  const close = () => { setSeed(''); w.setAuthOpen(false); };

  async function attachGmail(addr: string) {
    if (!pendingGmail) return;
    const p = loadProfile(addr);
    const next = {
      ...p,
      gmail: { email: pendingGmail.email, status: pendingGmail.status, linkedAt: Date.now() },
    };
    saveProfile(addr, next);
    w.updateProfile(next);
    setPendingGmail(null);
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true); setErr(null);
    try { await fn(); } catch (e) {
      setErr(e instanceof Error ? e.message : 'Something went wrong.');
    } finally { setBusy(false); }
  }

  const startCreate = () => run(async () => {
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');
    if (password !== password2) throw new Error('Passwords do not match.');
    const created = w.createEmbedded();
    setSeed(created.seed);
    setSeedAddr(created.address);
    setView('backup');
  });

  const finishBackup = () => run(async () => {
    const words = seed.split(' ');
    for (const i of confirmIdx) {
      if ((confirmWords[i] ?? '').trim().toLowerCase() !== words[i]) {
        throw new Error(`Word #${i + 1} does not match. Check your written backup.`);
      }
    }
    const addr = await w.activateEmbedded(seed, password);
    await attachGmail(addr);
    setSeed('');
    close();
  });

  const doUnlock = () => run(async () => {
    const addr = await w.unlockEmbedded(password);
    await attachGmail(addr);
    close();
  });

  const doImport = () => run(async () => {
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');
    if (password !== password2) throw new Error('Passwords do not match.');
    const addr = await w.importSeed(importText, password);
    await attachGmail(addr);
    setImportText('');
    close();
  });

  const requestCode = () => run(async () => {
    const handle = xHandle.trim().replace(/^@/, '');
    if (!handle) throw new Error('Enter your X username.');
    const res = await fetch(`${EMAIL_CODE_API}/request-code`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ xHandle: handle }),
    });
    if (!res.ok) throw new Error('Could not send a code. Is this X account connected to a Gmail on ForgePact?');
    setCodeSent(true);
  });

  const verifyCode = () => run(async () => {
    const handle = xHandle.trim().replace(/^@/, '');
    const res = await fetch(`${EMAIL_CODE_API}/verify-code`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ xHandle: handle, code: code.trim() }),
    });
    if (!res.ok) throw new Error('That code is wrong or expired.');
    // Code verified by the backend; the wallet itself still unlocks locally.
    setView(w.hasEmbedded ? 'unlock' : 'import');
  });

  const back = view !== 'menu' && (
    <button className="btn-ghost !px-2.5" onClick={() => { setErr(null); setView('menu'); }}
            aria-label="Back">
      <ArrowLeft size={15} />
    </button>
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
         onClick={close}>
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-line bg-navy p-6 shadow-2xl sm:rounded-3xl"
           onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
           aria-label="Sign in to ForgePact">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {back}
            <h2 className="font-display text-xl font-bold">
              {view === 'menu' && 'Sign in'}
              {view === 'gmail' && 'Login dengan Gmail'}
              {view === 'create' && 'Buat akun ForgePact'}
              {view === 'backup' && 'Backup seed phrase'}
              {view === 'import' && 'Import seed phrase'}
              {view === 'unlock' && 'Unlock akun'}
              {view === 'xlogin' && 'Login pakai X'}
            </h2>
          </div>
          <button className="btn-ghost !px-2.5" onClick={close} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {err && (
          <p className="mt-4 flex items-start gap-2 rounded-xl border border-rose/40 bg-rose/10 px-3.5 py-2.5 text-sm text-rose">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {err}
          </p>
        )}

        {view === 'menu' && (
          <div className="mt-5 space-y-2.5">
            <button className="btn-primary w-full !py-3" onClick={() => setView('gmail')}>
              <Mail size={16} /> Login dengan Gmail
            </button>
            <button className="btn-ghost w-full !py-3" disabled={busy}
                    onClick={() => run(async () => { await w.connectInjected(); close(); })}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Wallet size={16} />}
              Connect wallet (MetaMask / Rabby)
            </button>
            <button className="btn-ghost w-full !py-3" onClick={() => setView('xlogin')}>
              <XIcon size={15} /> Login pakai X + kode email
            </button>
            {w.hasEmbedded && (
              <button className="btn-ghost w-full !py-3" onClick={() => setView('unlock')}>
                <Lock size={16} /> Unlock akun di perangkat ini
                {w.embeddedAddress && <span className="num text-mist">{shortAddr(w.embeddedAddress)}</span>}
              </button>
            )}
            <div className="flex gap-2.5 pt-1">
              <button className="btn-ghost flex-1" onClick={() => setView('create')}>
                <KeyRound size={15} /> Buat wallet baru
              </button>
              <button className="btn-ghost flex-1" onClick={() => setView('import')}>
                Import seed
              </button>
            </div>
            <p className="pt-2 text-xs leading-relaxed text-mist">
              Akun ForgePact = wallet yang dibuat &amp; terenkripsi di browser ini.
              Tidak ada server ForgePact yang menyimpan seed phrase kamu.
              Testnet only — jangan pakai untuk dana mainnet besar.
            </p>
          </div>
        )}

        {view === 'gmail' && (
          <div className="mt-5 space-y-4">
            {googleConfigured ? (
              <>
                <p className="text-sm text-mist">
                  Masuk dengan akun Google kamu. Setelah itu wallet ForgePact
                  kamu terhubung otomatis di perangkat ini.
                </p>
                <div ref={googleBtn} className="flex justify-center" />
              </>
            ) : (
              <>
                <p className="flex items-start gap-2 rounded-xl border border-amber/40 bg-amber/10 px-3.5 py-2.5 text-sm text-amber">
                  <ShieldAlert size={15} className="mt-0.5 shrink-0" />
                  <span>
                    Login Google resmi belum diaktifkan pemilik proyek (butuh
                    Google Client ID gratis — panduan di docs/auth-setup.md).
                    Sementara ini: tulis alamat Gmail kamu, lalu buat/unlock
                    wallet ForgePact. Gmail tersimpan di profil perangkat ini
                    dengan status <b>belum terverifikasi Google</b>.
                  </span>
                </p>
                <div>
                  <label className="label" htmlFor="gmail-input">Alamat Gmail</label>
                  <input id="gmail-input" className="input" type="email" autoComplete="email"
                         placeholder="nama@gmail.com" value={email}
                         onChange={(e) => setEmail(e.target.value.trim())} />
                </div>
                <button className="btn-primary w-full !py-3"
                        disabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)}
                        onClick={() => {
                          setPendingGmail({ email, status: 'local' });
                          setView(w.hasEmbedded ? 'unlock' : 'create');
                        }}>
                  Lanjut — {w.hasEmbedded ? 'unlock wallet' : 'buat wallet otomatis'}
                </button>
              </>
            )}
          </div>
        )}

        {view === 'create' && (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-mist">
              Wallet baru dibuat otomatis di browser ini dan dikunci dengan
              password kamu{pendingGmail ? <> untuk <b className="text-fog">{pendingGmail.email}</b></> : ''}.
              Langkah berikutnya: backup seed phrase — satu-satunya cara
              memulihkan akun di perangkat lain.
            </p>
            <div>
              <label className="label" htmlFor="pw1">Password perangkat (min. 8 karakter)</label>
              <input id="pw1" className="input" type="password" autoComplete="new-password"
                     value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pw2">Ulangi password</label>
              <input id="pw2" className="input" type="password" autoComplete="new-password"
                     value={password2} onChange={(e) => setPassword2(e.target.value)} />
            </div>
            <button className="btn-primary w-full !py-3" disabled={busy} onClick={startCreate}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
              Buat wallet + seed phrase
            </button>
          </div>
        )}

        {view === 'backup' && (
          <div className="mt-5 space-y-4">
            <p className="flex items-start gap-2 rounded-xl border border-rose/40 bg-rose/10 px-3.5 py-2.5 text-sm text-rose">
              <ShieldAlert size={16} className="mt-0.5 shrink-0" />
              <span>
                Tulis 12 kata ini di kertas, urut. Siapa pun yang punya kata-kata
                ini menguasai dana wallet ini. Jangan screenshot, jangan kirim
                ke siapa pun — termasuk yang mengaku tim ForgePact/LitVM.
                ForgePact tidak bisa memulihkannya untuk kamu.
              </span>
            </p>
            <div className="grid grid-cols-3 gap-2" aria-label="Seed phrase">
              {seed.split(' ').map((word, i) => (
                <div key={i} className="rounded-lg border border-line bg-panel px-2.5 py-2 text-sm">
                  <span className="num mr-1.5 text-xs text-mist">{i + 1}</span>
                  <span className="font-mono">{word}</span>
                </div>
              ))}
            </div>
            <p className="num text-xs text-mist">Wallet: {seedAddr}</p>
            <label className="flex items-start gap-2.5 text-sm text-fog">
              <input type="checkbox" className="mt-1" checked={ack}
                     onChange={(e) => setAck(e.target.checked)} />
              Saya sudah menulis seed phrase di tempat aman dan paham risikonya.
            </label>
            {ack && (
              <div className="space-y-3">
                <p className="text-sm text-mist">Konfirmasi backup — isi kata berikut:</p>
                {confirmIdx.map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <label className="w-20 text-sm text-mist" htmlFor={`word-${i}`}>Kata #{i + 1}</label>
                    <input id={`word-${i}`} className="input font-mono" autoComplete="off"
                           value={confirmWords[i] ?? ''}
                           onChange={(e) => setConfirmWords({ ...confirmWords, [i]: e.target.value })} />
                  </div>
                ))}
                <button className="btn-primary w-full !py-3" disabled={busy} onClick={finishBackup}>
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  Selesai — aktifkan akun
                </button>
                <button className="btn-ghost w-full" disabled={busy}
                        onClick={() => run(async () => {
                          const addr = await w.activateEmbedded(seed, password);
                          const ks = loadKeystore();
                          if (ks) downloadJson(`forgepact-backup-${addr.slice(0, 8)}.json`, ks);
                          await attachGmail(addr);
                          setSeed('');
                          close();
                        })}>
                  <Download size={15} /> Unduh file backup terenkripsi + aktifkan
                </button>
                <p className="text-xs text-mist">
                  File backup berisi seed terenkripsi password kamu — tetap
                  butuh password untuk membuka. Simpan keduanya terpisah.
                </p>
              </div>
            )}
          </div>
        )}

        {view === 'import' && (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-mist">
              Pulihkan akun dari seed phrase 12/24 kata. Seed hanya diproses
              di browser ini dan disimpan terenkripsi password baru kamu.
            </p>
            <div>
              <label className="label" htmlFor="seed-input">Seed phrase</label>
              <textarea id="seed-input" className="input font-mono" rows={3} autoComplete="off"
                        placeholder="word1 word2 word3 …" value={importText}
                        onChange={(e) => setImportText(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pw3">Password perangkat baru (min. 8)</label>
              <input id="pw3" className="input" type="password" autoComplete="new-password"
                     value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pw4">Ulangi password</label>
              <input id="pw4" className="input" type="password" autoComplete="new-password"
                     value={password2} onChange={(e) => setPassword2(e.target.value)} />
            </div>
            <button className="btn-primary w-full !py-3" disabled={busy || !importText.trim()}
                    onClick={doImport}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
              Import + hubungkan
            </button>
          </div>
        )}

        {view === 'unlock' && (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-mist">
              Akun ForgePact di perangkat ini
              {w.embeddedAddress && <> (<span className="num text-fog">{shortAddr(w.embeddedAddress)}</span>)</>}.
              Masukkan password perangkat untuk unlock. Auto-lock setelah 15 menit tidak aktif.
            </p>
            <div>
              <label className="label" htmlFor="pw-unlock">Password</label>
              <input id="pw-unlock" className="input" type="password" autoComplete="current-password"
                     value={password} onChange={(e) => setPassword(e.target.value)}
                     onKeyDown={(e) => { if (e.key === 'Enter') doUnlock(); }} />
            </div>
            <button className="btn-primary w-full !py-3" disabled={busy || !password} onClick={doUnlock}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
              Unlock
            </button>
            <button className="w-full text-center text-sm text-mist hover:text-paper"
                    onClick={() => setView('import')}>
              Lupa password? Pulihkan dari seed phrase
            </button>
          </div>
        )}

        {view === 'xlogin' && (
          <div className="mt-5 space-y-4">
            {emailCodeConfigured ? (
              <>
                <p className="text-sm text-mist">
                  Untuk akun yang sudah connect X + Gmail: kode 6 digit dikirim
                  ke Gmail terhubung, berlaku 10 menit.
                </p>
                <div>
                  <label className="label" htmlFor="x-handle">Username X</label>
                  <input id="x-handle" className="input" placeholder="@username"
                         value={xHandle} onChange={(e) => setXHandle(e.target.value)} />
                </div>
                {!codeSent ? (
                  <button className="btn-primary w-full !py-3" disabled={busy} onClick={requestCode}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                    Kirim kode ke email
                  </button>
                ) : (
                  <>
                    <div>
                      <label className="label" htmlFor="email-code">Kode verifikasi</label>
                      <input id="email-code" className="input num text-center text-lg tracking-[0.4em]"
                             inputMode="numeric" maxLength={6} placeholder="••••••"
                             value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                    </div>
                    <button className="btn-primary w-full !py-3" disabled={busy || code.length !== 6}
                            onClick={verifyCode}>
                      Verifikasi + lanjut unlock wallet
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <p className="flex items-start gap-2 rounded-xl border border-amber/40 bg-amber/10 px-3.5 py-2.5 text-sm text-amber">
                  <ShieldAlert size={15} className="mt-0.5 shrink-0" />
                  <span>
                    Login X + kode email belum aktif: situs statis tidak bisa
                    mengirim email sendiri, butuh backend kecil + layanan email
                    milik pemilik proyek. Kontrak API + langkah aktivasinya ada
                    di docs/auth-setup.md. Tidak ada kode yang dikirim sekarang.
                  </span>
                </p>
                <p className="text-sm text-mist">
                  Sementara ini masuk pakai Gmail/akun ForgePact atau wallet
                  extension. Connect X + Gmail bisa dilakukan di menu Edit
                  Profile setelah masuk, supaya siap saat backend aktif.
                </p>
                <button className="btn-primary w-full !py-3"
                        onClick={() => setView(w.hasEmbedded ? 'unlock' : 'gmail')}>
                  Masuk dengan akun ForgePact
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
