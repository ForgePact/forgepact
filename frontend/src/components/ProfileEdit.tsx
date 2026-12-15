import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, Camera, CheckCircle2, Download, KeyRound, Loader2, Lock,
  Mail, ShieldAlert, Trash2, Upload,
} from 'lucide-react';
import { useWallet } from '../lib/wallet';
import { googleConfigured, xConfigured } from '../lib/authConfig';
import {
  Profile, downloadJson, fileToAvatar, loadKeystore, randomCode,
} from '../lib/account';
import { Avatar, XIcon } from './ui';

export default function ProfileEdit() {
  const w = useWallet();
  const [nickname, setNickname] = useState(w.profile.nickname);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [xHandle, setXHandle] = useState(w.profile.x?.handle ?? '');
  const [xCode, setXCode] = useState(w.profile.x?.code ?? '');
  const [proofUrl, setProofUrl] = useState(w.profile.x?.proofUrl ?? '');
  const [gmail, setGmail] = useState(w.profile.gmail?.email ?? '');
  const [revealPw, setRevealPw] = useState('');
  const [revealed, setRevealed] = useState('');
  const [forgetArm, setForgetArm] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNickname(w.profile.nickname);
    setXHandle(w.profile.x?.handle ?? '');
    setGmail(w.profile.gmail?.email ?? '');
  }, [w.address]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!w.address) return null;
  const address = w.address;

  const save = (p: Profile, note: string) => {
    w.updateProfile(p);
    setMsg(note); setErr(null);
  };

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setBusy(true); setErr(null);
    try {
      const avatar = await fileToAvatar(file);
      save({ ...w.profile, avatar }, 'Foto profil tersimpan di perangkat ini.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal memproses foto.');
    } finally { setBusy(false); }
  }

  function startXLink() {
    const handle = xHandle.trim().replace(/^@/, '');
    if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) {
      setErr('Username X tidak valid (1–15 karakter huruf/angka/_).');
      return;
    }
    const code = randomCode('FORGEPACT');
    setXCode(code);
    setErr(null);
    setMsg(`Kode dibuat. Tulis "${code}" di bio atau post X @${handle}, lalu tempel link-nya di bawah.`);
  }

  function confirmXLink() {
    const handle = xHandle.trim().replace(/^@/, '');
    if (!xCode) { setErr('Buat kode dulu.'); return; }
    if (!/^https:\/\/(x\.com|twitter\.com)\//.test(proofUrl.trim())) {
      setErr('Tempel link post/profil X yang memuat kode (https://x.com/…).');
      return;
    }
    save({
      ...w.profile,
      x: { handle, status: 'manual', code: xCode, proofUrl: proofUrl.trim(), linkedAt: Date.now() },
    }, 'X terhubung (verifikasi manual).');
  }

  function connectGmail() {
    const email = gmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setErr('Alamat email tidak valid.');
      return;
    }
    save({
      ...w.profile,
      gmail: { email, status: 'local', linkedAt: Date.now() },
    }, 'Gmail tersimpan di profil perangkat ini.');
  }

  async function reveal() {
    setBusy(true); setErr(null);
    try {
      setRevealed(await w.revealSeed(revealPw));
      setRevealPw('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal membuka seed.');
    } finally { setBusy(false); }
  }

  async function importProfile(file: File | undefined) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Profile;
      if (typeof parsed.nickname !== 'string') throw new Error('File profil tidak valid.');
      setNickname(parsed.nickname);
      setXHandle(parsed.x?.handle ?? '');
      setGmail(parsed.gmail?.email ?? '');
      save({ ...parsed }, 'Profil diimpor ke perangkat ini.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal impor profil.');
    }
  }

  return (
    <div className="mt-8 space-y-4">
      {msg && (
        <p className="flex items-center gap-2 rounded-xl border border-cyan/40 bg-cyan/10 px-3.5 py-2.5 text-sm text-cyan-soft">
          <CheckCircle2 size={15} /> {msg}
        </p>
      )}
      {err && (
        <p className="flex items-center gap-2 rounded-xl border border-rose/40 bg-rose/10 px-3.5 py-2.5 text-sm text-rose">
          <AlertTriangle size={15} /> {err}
        </p>
      )}

      {/* Edit profile */}
      <section className="card p-6" aria-label="Edit profile">
        <h2 className="font-display text-lg font-semibold">Edit profile</h2>
        <p className="mt-1 text-xs leading-relaxed text-mist">
          Nickname + foto tersimpan lokal di browser ini, terikat wallet kamu —
          bukan on-chain dan tidak terlihat pengunjung lain. Ekspor profil
          untuk pindah perangkat. (Menyimpan on-chain/IPFS butuh biaya gas/hosting;
          belum diaktifkan.)
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-5">
          <div className="relative">
            <Avatar size={84} />
            <button className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-panel2 text-fog hover:text-paper"
                    onClick={() => fileRef.current?.click()} aria-label="Upload profile photo"
                    disabled={busy}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
                   onChange={(e) => onPhoto(e.target.files?.[0])} />
          </div>
          <div className="min-w-[220px] flex-1">
            <label className="label" htmlFor="nickname">Nickname</label>
            <div className="flex gap-2">
              <input id="nickname" className="input" maxLength={32}
                     placeholder="Nama tampilan kamu" value={nickname}
                     onChange={(e) => setNickname(e.target.value)} />
              <button className="btn-primary shrink-0"
                      onClick={() => save({ ...w.profile, nickname: nickname.trim() },
                        'Nickname tersimpan.')}>
                Simpan
              </button>
            </div>
            {w.profile.avatar && (
              <button className="mt-2 text-xs text-mist hover:text-rose"
                      onClick={() => save({ ...w.profile, avatar: null }, 'Foto dihapus.')}>
                Hapus foto
              </button>
            )}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={() =>
            downloadJson(`forgepact-profile-${address.slice(0, 8)}.json`, w.profile)}>
            <Download size={14} /> Ekspor profil
          </button>
          <button className="btn-ghost" onClick={() => importRef.current?.click()}>
            <Upload size={14} /> Impor profil
          </button>
          <input ref={importRef} type="file" accept="application/json" className="hidden"
                 onChange={(e) => importProfile(e.target.files?.[0])} />
        </div>
      </section>

      {/* Connected accounts */}
      <section className="card p-6" aria-label="Connected accounts">
        <h2 className="font-display text-lg font-semibold">Connected accounts</h2>

        <div className="mt-5 border-b border-line pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-medium"><XIcon size={15} /> X account</span>
            {w.profile.x ? (
              <span className="chip !border-cyan/40 text-cyan-soft">
                @{w.profile.x.handle} · {w.profile.x.status === 'oauth'
                  ? 'terverifikasi OAuth' : 'terhubung (manual)'}
              </span>
            ) : <span className="chip">belum terhubung</span>}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-mist">
            {xConfigured
              ? 'X OAuth aktif di konfigurasi proyek.'
              : 'X OAuth resmi butuh Client ID pemilik proyek (docs/auth-setup.md). Sementara: verifikasi manual pakai kode di bio/post — statusnya jujur "manual", bukan bukti kriptografis.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input className="input !w-52" placeholder="@username" value={xHandle}
                   onChange={(e) => setXHandle(e.target.value)} aria-label="X username" />
            <button className="btn-ghost" onClick={startXLink}>Buat kode verifikasi</button>
            {w.profile.x && (
              <button className="btn-ghost !text-rose"
                      onClick={() => save({ ...w.profile, x: null }, 'X diputus.')}>
                Putuskan
              </button>
            )}
          </div>
          {xCode && (
            <div className="mt-3 space-y-2">
              <p className="text-sm text-mist">
                Tulis kode ini di bio atau post X kamu:{' '}
                <code className="num rounded bg-navy px-2 py-0.5 text-fog">{xCode}</code>
              </p>
              <div className="flex flex-wrap gap-2">
                <input className="input min-w-[240px] flex-1" placeholder="https://x.com/username/status/…"
                       value={proofUrl} onChange={(e) => setProofUrl(e.target.value)}
                       aria-label="Link bukti X" />
                <button className="btn-primary" onClick={confirmXLink}>Hubungkan X</button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-medium"><Mail size={15} /> Gmail account</span>
            {w.profile.gmail ? (
              <span className="chip !border-cyan/40 text-cyan-soft">
                {w.profile.gmail.email} · {w.profile.gmail.status === 'oauth'
                  ? 'terverifikasi Google' : 'tersimpan (belum terverifikasi)'}
              </span>
            ) : <span className="chip">belum terhubung</span>}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-mist">
            {googleConfigured
              ? 'Login Google aktif — pakai tombol Sign in untuk verifikasi resmi.'
              : 'Verifikasi Google resmi butuh Client ID pemilik proyek (docs/auth-setup.md). Alamat yang disimpan di sini dipakai untuk kode email setelah backend aktif.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input className="input !w-72" type="email" placeholder="nama@gmail.com"
                   value={gmail} onChange={(e) => setGmail(e.target.value)}
                   aria-label="Gmail address" />
            <button className="btn-ghost" onClick={connectGmail}>Connect Gmail</button>
            {w.profile.gmail && (
              <button className="btn-ghost !text-rose"
                      onClick={() => save({ ...w.profile, gmail: null }, 'Gmail diputus.')}>
                Putuskan
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Account security */}
      <section className="card p-6" aria-label="Account security">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <ShieldAlert size={18} className="text-amber" /> Keamanan akun
        </h2>
        {w.mode === 'embedded' ? (
          <div className="mt-3 space-y-4">
            <p className="text-sm leading-relaxed text-mist">
              Kamu masuk dengan akun ForgePact (embedded wallet). Seed phrase
              terenkripsi password di browser ini; auto-lock 15 menit.
              Backup seed = satu-satunya pemulihan. Testnet only.
            </p>
            {!revealed ? (
              <div className="flex flex-wrap gap-2">
                <input className="input !w-64" type="password" placeholder="Password untuk lihat seed"
                       value={revealPw} onChange={(e) => setRevealPw(e.target.value)}
                       aria-label="Password to reveal seed" />
                <button className="btn-ghost" disabled={busy || !revealPw} onClick={reveal}>
                  <KeyRound size={14} /> Lihat seed phrase
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-rose/40 bg-rose/10 p-4">
                <p className="text-sm text-rose">
                  Jangan screenshot / bagikan. Tutup setelah dicatat.
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {revealed.split(' ').map((word, i) => (
                    <div key={i} className="rounded-lg border border-line bg-panel px-2.5 py-2 text-sm">
                      <span className="num mr-1.5 text-xs text-mist">{i + 1}</span>
                      <span className="font-mono">{word}</span>
                    </div>
                  ))}
                </div>
                <button className="btn-ghost mt-3" onClick={() => setRevealed('')}>
                  Sembunyikan
                </button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" onClick={() => {
                const ks = loadKeystore();
                if (ks) downloadJson(`forgepact-backup-${address.slice(0, 8)}.json`, ks);
              }}>
                <Download size={14} /> Unduh backup terenkripsi
              </button>
              <button className="btn-ghost" onClick={() => { w.lockEmbedded(); w.connect(); }}>
                <Lock size={14} /> Lock sekarang
              </button>
              {!forgetArm ? (
                <button className="btn-ghost !text-rose" onClick={() => setForgetArm(true)}>
                  <Trash2 size={14} /> Lupakan wallet di perangkat ini
                </button>
              ) : (
                <button className="btn-ghost !border-rose/60 !text-rose"
                        onClick={() => { w.forgetEmbedded(); }}>
                  Yakin? Tanpa seed backup, akun hilang permanen. Klik untuk hapus.
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm leading-relaxed text-mist">
            Kamu masuk dengan wallet extension (MetaMask/Rabby). Seed phrase
            dikelola extension itu — ForgePact tidak pernah melihatnya.
            Profil + connected accounts di atas tetap tersimpan lokal terikat
            alamat ini.
          </p>
        )}
      </section>
    </div>
  );
}
