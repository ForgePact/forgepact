# Auth setup — Gmail login, X login, email verification codes

ForgePact is a static site with no server. Accounts work today without any
setup: the **embedded wallet** is created in the user's browser, its seed
phrase is encrypted with the user's password (PBKDF2-HMAC-SHA256 210k →
AES-256-GCM) and stored only in that browser. MetaMask/Rabby connect also
works as before.

Three optional integrations need credentials that only the project owner
can create. Until each is configured, the UI labels its status honestly
("belum terverifikasi Google", "terhubung (manual)", "belum aktif") and
never pretends a verification or an email happened.

All integration points live in one file:
`frontend/src/lib/authConfig.ts` — fill in the constants, rebuild
(`cd frontend && npm run build`), redeploy. Client IDs are public
identifiers; **never** put a client secret or email API key in the frontend.

## 1. Login dengan Gmail (Google Identity Services) — free, ~5 minutes

1. Open https://console.cloud.google.com/apis/credentials and create (or
   pick) a project, e.g. `ForgePact`.
2. Configure the OAuth consent screen: External, app name `ForgePact`,
   your support email. Scopes: only `openid`, `email`, `profile`.
3. Create credentials → **OAuth client ID** → type **Web application**.
4. Authorized JavaScript origins: add every origin the site is served
   from, e.g. `https://indigo-rose-g2v97.ship.place` (interim, expires
   22 Dec 2026) and the GitHub Pages origin once it exists. Add both in
   one sitting so the setup does not need redoing when the site moves.
   (Origins change when the interim host URL changes — it changed three
   times on 15 Dec alone — so do GitHub Pages first if you can, then
   create the Client IDs once against the permanent origin.)
5. Copy the Client ID (`…apps.googleusercontent.com`) into
   `GOOGLE_CLIENT_ID` in `frontend/src/lib/authConfig.ts`, rebuild, redeploy.

What changes: "Login dengan Gmail" shows the real Google button. After
Google sign-in the email is attached to the profile with status
`terverifikasi Google`, and the embedded wallet is created/unlocked in the
same flow.

Honest limit: the browser decodes Google's ID token to read the email.
That is fine for attaching an identity label on a testnet app, but it is
not server-side verification. If ForgePact ever gates anything valuable on
the email, verify the ID token on a backend (Google's tokeninfo/JWKS)
before trusting it.

## 2. Connect X account (X OAuth 2.0 PKCE) — free tier

1. Create an app at https://developer.x.com (free tier is enough for
   login; note the free tier's rate limits).
2. Enable OAuth 2.0, type **Public client** (PKCE, no secret in browser),
   scopes `tweet.read users.read`, callback URL = the site origin + path
   you will handle the redirect on.
3. Copy the Client ID into `X_CLIENT_ID` in `authConfig.ts`, rebuild.

Until then, Edit Profile offers **manual** X linking: the user posts a
unique code (`FORGEPACT-XXXXXX`) in their bio/post and pastes the link.
The profile labels this `terhubung (manual)` — it is an attestation aid,
not cryptographic proof, and the UI says so.

## 3. Login pakai X + kode verifikasi email — needs a tiny backend

A static page cannot send email. This flow needs one small backend
(serverless function is enough) plus an email service account owned by the
project owner (free tiers: Resend, Brevo, Mailjet — API key stays on the
backend, never in this repo or the frontend).

Set `EMAIL_CODE_API` in `authConfig.ts` to the backend base URL. The
frontend then calls exactly:

### `POST {EMAIL_CODE_API}/request-code`
Request: `{ "xHandle": "username" }`
Backend must:
- Look up the Gmail connected to that X handle (this requires the backend
  to hold the X↔Gmail↔wallet mapping — i.e. connected accounts must be
  registered server-side when users link them; local-only profiles cannot
  be looked up).
- Generate a 6-digit code, store only its hash with a **10-minute expiry**,
  max **5 verification attempts**, max **3 codes per handle per hour**
  (rate-limit by handle and IP).
- Email the code to the connected Gmail.
- Always respond `200 { "ok": true }` whether or not the handle exists
  (do not leak which X accounts are registered).

### `POST {EMAIL_CODE_API}/verify-code`
Request: `{ "xHandle": "username", "code": "123456" }`
Backend must:
- Compare against the stored hash, enforce expiry + attempt limit,
  invalidate the code after success or after 5 failures.
- Respond `200 { "ok": true }` on success, `400` otherwise.
- Never log the code itself.

After the code verifies, the frontend still unlocks the embedded wallet
locally with the device password — the email code proves identity, it does
not (and must not) carry the seed phrase. A future version could replace
the password step with a backend-issued session + passkey/WebAuthn, but
that is a bigger design and is not claimed today.

## Security notes

- Seed phrases never leave the browser; there is no ForgePact server to
  receive them. Anyone asking for a seed phrase is scamming.
- Embedded wallet risk = device/browser risk (malware, XSS, shared
  computer). Auto-lock after 15 minutes; testnet only; do not use for
  large mainnet funds. MetaMask/Rabby remain the safer option.
- Profile data (nickname, photo, connected accounts) is local to the
  browser, keyed by wallet address, exportable as JSON. It is not
  on-chain and not visible to other visitors.
