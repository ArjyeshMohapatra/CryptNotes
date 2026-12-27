# CryptNotes

A private, end-to-end encrypted notebook app where only you can read your notes.

## What It Solves

Most note apps store your content in plain text on their servers—meaning anyone with database access can read it. CryptNotes takes a zero-knowledge approach: everything sensitive (notebook names, descriptions, note titles, and soon note content) is encrypted on your device before it ever reaches the backend.

- **Server can't read your data** — Postgres only stores opaque ciphertext and nonces.
- **No forced hierarchy** — create standalone notes instantly and organize them into notebooks whenever you want.
- **Seamless multi-tab sessions** — unlocking or logging out in one tab syncs across the rest automatically.

## Architecture

CryptNotes is a **Next.js (App Router)** app backed by **PostgreSQL (Neon)** with **Drizzle ORM**:

- **Client-Side Cryptography** — The browser derives keys using **Argon2id** (`hash-wasm`) and creates a non-extractable **AES-256-GCM** master key stored locally in **IndexedDB**. Every field is encrypted with a fresh random 12-byte IV before upload and decrypted locally on read.
- **Zero-Knowledge Key Wrapping** — On signup, the master key is wrapped with a password-derived key and stored on the server. On login, the server returns the wrapped key so the browser can unwrap it locally without the plaintext key ever leaving your device.
- **Session Management** — Auth uses database-backed `HttpOnly` session cookies (SHA-256 hashed tokens) with transactional rotation on login and cross-tab sync via `BroadcastChannel`.
- **API & Storage** — Next.js route handlers validate requests with **Zod**, enforce per-user ownership, and store encrypted values as `bytea` (serialized to/from Base64 over JSON).

## Getting Started

```bash
npm install
# Add DATABASE_URL to .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
