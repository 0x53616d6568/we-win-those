# Hosting the website on Vercel

Neon is already provisioned and the schema is applied. This file is the to-do
list to get the Next.js site running on Vercel, in order, with the exact
blockers found in the code — not generic advice.

Last verified against the repo: `main` @ `4e0e9a5`, Next 16.5.1, React 19.3.

## 0. What is already true

| Fact | Evidence |
| --- | --- |
| The build needs no database and no secret | `Dockerfile` build stage comment; every page and route is `export const dynamic = "force-dynamic"` (`/api/health` included) |
| The Neon schema is applied | `neondb`: 16 tables + `drizzle.__drizzle_migrations` |
| …but the database is **empty** | `martyrs`, `monuments`, `candles`, `users` all return 0 rows |
| The repo already anticipates Vercel | `.vercelignore` (keeps only `data/uploads/m/demo`), `next.config.ts` `outputFileTracingIncludes` for `/media/[...path]` |
| Deploy size is fine | `public/` 12.7 MB (9.6 MB is the 3D wall), demo media 2.3 MB |
| `DATABASE_URL` already uses the Neon pooler | `ep-sweet-art-bh0jkg8p-pooler.c-10.eu-central-1.aws.neon.tech` |

## 1. Pick the target before clicking anything

**Target A — hosted demonstration (recommended first).** The public register,
the map, the 3D wall, the API and the admin panel run; media upload, video
ingestion and outgoing mail stay off. Half a day, no code change.

**Target B — full parity with the Docker deployment.** Needs object storage,
a serverless-compatible scanner, video transcoding outside the function, and a
mail cron. Multi-day, real code changes. Do A first, then B.

What breaks on Vercel, from the code:

| Subsystem | Where | Why Vercel breaks it | Target A | Target B |
| --- | --- | --- | --- | --- |
| Uploads | `src/lib/uploads.ts` writes to `UPLOAD_DIR` (`./data/uploads`), `flag: "wx"` | Serverless filesystem is read-only except `/tmp`, and `/tmp` dies with the instance | Disabled (admin shows the upload error) | Move to Vercel Blob / S3, client-side upload |
| Antivirus | `saveUpload` throws unless clamd answers `clean` (`src/lib/uploads.ts:91`) | No clamd reachable | Upload fails (acceptable) | External scan service or VirusTotal |
| Video | `src/lib/video.ts` shells out to `ffprobe`/`ffmpeg`, 30-minute timeout; run by the `video:worker` container | No ffmpeg, no 30-minute function | Disabled | Convert in the browser (`ffmpeg.wasm`) or a separate worker |
| Mail | `scripts/mail-worker.ts` polls the `notifications` outbox in a loop | No long-running process | Queue stays unsent | Vercel Cron route, or Resend/Postmark for security codes |
| Request bodies | `next.config.ts` allows 20 MB server actions and 200 MB proxied bodies | Vercel caps function request bodies at ~4.5 MB | Irrelevant (uploads off) | Required for blob client uploads |
| Startup work | `scripts/entrypoint.sh`: migrations, seed, `db-roles.ts` | Nothing equivalent on Vercel | Run once from your machine | Same, in a deploy step |
| Lockfile | written by npm 11 (`package-lock.json`) | Node 22 ships npm 10, which rejects it — this is why `Dockerfile` and `ci.yml` both upgrade npm | Set the install command (step 3) | Same |
| Connection pool | `src/db/index.ts`, `max: 10` per instance | Many warm instances × 10 connections | Pooler URL is enough | Optional: lower `max` to 3–5 |

## 2. Prepare Neon (once)

1. **Keep two URLs.** The app uses the pooled host (`-pooler`); migrations and
   seeds use the direct host (drop `-pooler`). PgBouncer in transaction mode is
   the wrong place for DDL and long locks.
2. **Least privilege (recommended).** The Docker deployment runs as
   `athar_web`, not as the database owner (`scripts/db-roles.ts`, `GRANT`
   list). Reproduce that on Neon:
   ```bash
   # .env: DATABASE_URL=<direct owner URL>, ATHAR_WEB_PASSWORD / ATHAR_VIDEO_PASSWORD
   # (two distinct 64-hex values: openssl rand -hex 32)
   node --import tsx scripts/db-roles.ts
   ```
   Then give Vercel the `athar_web` password in the pooled URL — not the owner
   password.
3. **Migrate + seed against Neon** (direct URL, from the repo root):
   ```powershell
   $env:DATABASE_URL = "postgresql://athar_web:<web-password>@<direct-host>/neondb?sslmode=require"
   npm run db:migrate
   npm run db:seed -- --demo      # fictional dataset + demo banner
   # or: npm run db:seed          # reference data + first administrator only
   ```
   `db:seed --demo` skips itself when `martyrs` already has rows, so it is safe
   to re-run.
4. **Decide `DEMO_MODE` now.** `true` loads the fictional dataset and keeps the
   demonstration banner; `false` is real operation and refuses `CHANGE_ME`
   placeholders. A jury demo should be `true`.

## 3. Create the Vercel project

1. **Add New → Project → import `0x53616d6568/we-win-those`.**
2. Settings that are not the default:
   - **Framework preset:** Next.js
   - **Root directory:** `./`
   - **Node.js version:** 22.x
   - **Install command:** `npm install -g npm@11.11.0 && npm ci --no-audit --no-fund`
     (npm 10 cannot read this lockfile — same fix as `Dockerfile` and CI)
   - **Build command:** `npm run build`
   - **Region:** Frankfurt (`fra1`) — Neon is in `eu-central-1`; keeping the
     function next to the database removes most of the round-trip latency
3. Add `"engines": { "node": "22.x" }` and `"packageManager": "npm@11.11.0"`
   to `package.json` so local, CI and Vercel agree.
4. Do **not** set an output directory or a custom `next start`; Vercel handles
   both.

## 4. Environment variables

Set these on **Production** and **Preview**. `NEXT_PUBLIC_TILE_URL` is compiled
into the bundle and the CSP — change it only with a redeploy.

| Variable | Value | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://athar_web:…@ep-…-pooler…/neondb?sslmode=require` | Pooled host, least-privilege role |
| `APP_SECRET` | `openssl rand -hex 32` | ≥32 chars; `src/lib/mfa.ts` refuses weak values in production |
| `CONTACT_ENCRYPTION_KEY` | `openssl rand -hex 32` | 64 hex chars; encrypts family contacts |
| `SITE_URL` | `https://<your-domain>` | QR codes, permanent links, OpenAPI server |
| `COOKIE_SECURE` | `true` | `src/lib/auth.ts:90` |
| `DEMO_MODE` | `true` for the jury demo, `false` for real operation | Banner + demo dataset |
| `CONTACT_EMAIL`, `DPO_EMAIL` | real addresses | Rendered on privacy/contribute |
| `NEXT_PUBLIC_TILE_URL` | `https://tile.openstreetmap.org/{z}/{x}/{y}.png` | Build-time; empty means the same default |
| `OPEN_DATA_INCLUDE_NAMES` | `false` unless the foundation has decided otherwise | Bulk export |

Leave unset on Vercel: `UPLOAD_DIR`, `MAX_VIDEO_MB`, `CLAMAV_HOST`,
`CLAMAV_PORT`, `MAILPIT_ENABLED`, `ATHAR_WAF_MODE`, `POSTGRES_*`,
`ATHAR_VIDEO_PASSWORD`. They belong to the Docker deployment; the last one is
only for `db-roles.ts` on your machine.

`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` are only read by seeding — keep them
out of Vercel and run the seed locally instead.

## 5. Deploy and verify

In this order, on the production URL:

1. `GET /api/health` → `{"status":"ok","db":true}` (503 means the pooler URL,
   the role grants, or the SSL mode is wrong).
2. `GET /` → 307 to `/ar`; then `/fr` and `/en`.
3. `/ar` home, `/ar/martyrs`, `/ar/map` (Leaflet tiles + marker clusters),
   `/ar/wall` (the 3D monument iframe), `/ar/developers` (OpenAPI links use
   `SITE_URL`).
4. `GET /api/v1/martyrs`, `/api/v1/stats`, `/api/v1/export/martyrs.csv`.
5. `/admin` → sign in with the seeded administrator → the verify page →
   change the password immediately.
6. `GET /media/m/demo/<one committed demo file>` → 200 (this is the tracing
   rule in `next.config.ts` doing its job).
7. Response headers: CSP with a per-request nonce, `X-Frame-Options: DENY`,
   HSTS, no `X-Powered-By`. Browser console clean on `/ar` and `/ar/map`.
8. `GET /q/<code>` and one monument QR PDF (`/admin/monuments/<id>/qr`) — the
   encoded URL must already be the real domain.
9. `GET /sw.js` → 200 with `Cache-Control: no-cache`.
10. Confirm the demonstration banner appears when `DEMO_MODE=true`.

## 6. Domain

1. Add the domain in Vercel → DNS records as instructed → wait for the
   certificate.
2. Update `SITE_URL` to `https://<domain>`, redeploy (QR codes, canonical
   links and the API description are generated from it).
3. Set `SITE_DOMAIN` only if you keep the Docker deployment as well — the
   Next.js app does not read it.

## 7. Post-launch operations

- **Mail:** nothing sends until a worker exists. Either a Vercel Cron route
  every few minutes (Pro: minute granularity; Hobby: once a day) that drains
  `notifications`, or send security codes inline through Resend/Postmark.
  Until then, treat "confirmation email" as unavailable in the demo.
- **Uploads:** keep them off and say so, or do Target B. The admin currently
  shows the scanner error (`scanner_unavailable`) when it cannot reach clamd.
- **Backups:** confirm the Neon restore window for the current plan, and keep
  a nightly `pg_dump` (or `npm run db:export`) as an independent copy.
- **WAF:** Caddy + Coraza is not part of Vercel. `ATHAR_WAF_MODE` is inert;
  use Vercel Firewall / edge rate limits, and remember the app already rate
  limits through `rate_hits`.
- **Preview deployments share the production database** unless you enable Neon
  branching for previews. Either enable it, or accept that previews write to
  the demo data.

## 8. Known limits to design around

| Limit | Consequence |
| --- | --- |
| ~4.5 MB function request body | Photos (12 MB), audio (40 MB) and video (150 MB) can never be posted through a server action |
| Function duration (60 s Hobby, 300 s Pro) | No transcoding; `video.ts` expects 30 minutes |
| Read-only filesystem | `saveUpload`, `/data/uploads`, `resolveUpload` need object storage |
| No background processes | `mail:worker`, `video:worker`, the ClamAV container, WAF, Caddy all vanish |
| Cron: daily on Hobby | A mail outbox needs a nearer schedule (Pro) or an external cron |
| No `scripts/entrypoint.sh` | Migrations, seed and role creation are manual, deliberate steps |

## 9. Two things that do transfer cleanly

- **`src/proxy.ts`** (the Next 16 replacement for `middleware.ts`) is compiled
  to the Node.js server, not to the edge runtime — verified in
  `next/dist/build/entries.js`, the proxy branch calls `onServer()`. The
  `node:crypto` import in `src/lib/csp.ts` is therefore safe, and the
  per-request CSP nonce keeps working.
- **Every page is `force-dynamic`**, which is exactly what the nonce-based CSP
  requires; Vercel will not try to pre-render pages that read cookies or the
  database.
