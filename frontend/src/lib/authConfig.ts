// ---------------------------------------------------------------------------
// Auth integration points.
//
// ForgePact is a static site: there is no ForgePact server. Three optional
// integrations need credentials that only the project owner can create.
// Until they are filled in, the UI says so honestly and falls back to the
// built-in embedded wallet (created and encrypted in the user's browser).
//
// 1) GOOGLE_CLIENT_ID — enables real "Login dengan Gmail" (Google Identity
//    Services). Create one free at https://console.cloud.google.com/apis/credentials
//    (OAuth client ID, type "Web application", add this site's origin).
//    Full steps: docs/auth-setup.md in the repository.
//
// 2) X_CLIENT_ID — enables X OAuth 2.0 (PKCE) account connection.
//    Create an app at https://developer.x.com (free tier is enough for
//    login). Full steps: docs/auth-setup.md.
//
// 3) EMAIL_CODE_API — base URL of a tiny backend that emails 6-digit
//    verification codes for "login with X + email code". A static page
//    cannot send email by itself. The exact API contract (endpoints,
//    payloads, expiry, rate limits) is in docs/auth-setup.md; any free
//    email service (Resend, Brevo, Mailjet…) behind a serverless function
//    can implement it with the owner's own API key.
//
// These are public identifiers (client IDs / a public API base URL), not
// secrets. Never put a client *secret* or email API key in this file.
// ---------------------------------------------------------------------------

export const GOOGLE_CLIENT_ID = '';
export const X_CLIENT_ID = '';
export const EMAIL_CODE_API = '';

export const googleConfigured = GOOGLE_CLIENT_ID.length > 0;
export const xConfigured = X_CLIENT_ID.length > 0;
export const emailCodeConfigured = EMAIL_CODE_API.length > 0;
