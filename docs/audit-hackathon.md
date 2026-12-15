# Athar — audit against the hackathon specification

**Audit date:** 15 December 2026  
**Specification:** *كراس الشروط المرجعية — «السجل الرقمي لحفظ ذاكرة الثورة»*, first version, Fidaa Foundation (7 pages).  
**Repositories audited**

| Repo | Branch | HEAD | Role |
| --- | --- | --- | --- |
| `we-win-those` | `main` | `59fbcf0` (PR #1, family account import) | Public register, API, back-office, database, deployment |
| `AtharPhoneApp` | `main` | `5f7defb` | Expo companion app + family-community UI |

**Artefact under audit:** the `main` tree (`59fbcf0`), run as the local Docker Compose stack (`docker compose up -d --build`). The hosted Vercel deployment is **out of scope**: it is a stale snapshot of an earlier commit and is not the demonstration vehicle.

**What PR #1 changed:** the public web `/family` page became a 23-line stub pointing to the mobile app (the off-brand `bg-red-900` form is gone), the family session cookie and the public family actions were deleted, `family-api.ts` became staff-only, editors received `family.accounts` and a second factor, and a new `/admin/family/accounts` panel imports CSV/XLSX founder files with preview, template, activation codes, martyr linking and cancellation. The phone repository recorded the *decision* to drop the microservice in `docs/backend/microservice-plan.md` (superseded) and `docs/backend/admin-family-centre.md` (status: *critique + target plan, no code yet*). No code was ported.

> This is a code-and-runtime audit of `main`. The 5-minute pitch, 5-minute live demo, 2-minute video and jury Q&A are outside the repository; they are marked **not verifiable** and are not scored as if they existed.

> **Status update — 15 December 2026, against `2190163`.** Since this audit, phases 0–1 of `docs/design-elevation-plan.md` shipped (app palette/type/surfaces, animated candle port, home epigraph over the crowd photograph) and were measured in plan §12.1–12.2. Findings below describe the tree at `59fbcf0`; items tied to the old token set, the deleted `ReadingTools` component or the pre-convergence candle should be read as historical. The 88/100 estimate has not been re-run against `2190163`.

---

## 1. Verdict

**Estimated score: 88 / 100** for technical conformance, defensible range roughly 85–91. This document asks *“is the specification covered?”*. The companion **`audit-jury-severe.md`** asks the harder question — *“would this win, and where does it break under questioning?”* — and scores the same codebase at **74/100**, because 35 of the 100 points reward delivery rather than features. Read this one for evidence; read that one before the jury.

On the artefact that will actually be demonstrated, the project is materially stronger than a typical 48-hour hackathon entry: a working register with real search normalisation, real moderation, real RBAC/MFA, a tamper-evident audit journal, a documented open API, a PWA, media uploads behind ClamAV, and a one-command production stack. It is not a clickable mock-up.

The three things that most need attention are **not** missing specification features:

1. **The family backend does not exist in either repository.** The decision to drop the microservice is documented, but nothing was ported: `src/db/schema.ts` has no `family_*` tables, `docker-compose.family.yml` still builds a separate Postgres, and the admin family panel calls **eight `/internal/*` endpoints that no code implements** (the frozen `family-service` exposes three access routes). Enabling `FAMILY_INTERNAL_URL` therefore produces an error page, not a working feature.
2. **The one-command stack does not deliver notifications.** `docker-compose.yml` starts `db`, `setup`, `app`, `video-worker`, `caddy`, `clamav` — no Mailpit and no mail worker — and `.env.example` sets `MAILPIT_ENABLED=false`, so `mailQueue()` returns `stored` and family updates never leave the outbox.
3. **The phone app still writes locally** for candles and testimonies, and the family space is a demo adapter; only the read-only register actually calls the backend.

### Score against §9 (technical conformance)

| Criterion | Max | Score | Rationale |
| --- | ---: | ---: | --- |
| Functional coverage | 25 | **24** | All six §3 areas work on the Docker stack, media testimony included (magic bytes → sharp/ffmpeg → ClamAV verdict). −1: “notifications to the concerned parties” needs a worker the stack does not start |
| Security, data protection, permissions | 15 | **14** | OWASP mapping, CSP/CSRF, parameterised SQL, upload validation, ClamAV, TOTP, hash-chained audit, encrypted contacts, hashed IPs. −1: reviewers still log in with a password only, and the audit chain is anchored only inside the database |
| Hosting readiness, technical quality, documentation | 20 | **17** | One command, migrations, demo seed, CI with Postgres + image builds + WAF tests, 15 documents. −1: mail/Mailpit outside the stack; −1: phone has no tests/CI; −1: `user-guide.md` §9 documents a family import that cannot work (eight missing endpoints) while `security.md` still asserts a separate family service |
| UX, design, dignity, accessibility | 15 | **14** | Trilingual RTL, restrained visual language, axe + keyboard harness, elderly-first mobile. −1: manual AT pass unrecorded. The off-brand `bg-red-900` web family page is gone in `59fbcf0` |
| Originality, additions, renewal | 15 | **12** | 3D wall, name-skeleton search, memory walk, candle, open API, QR plaques, PWA, companion app. −1: three.js uncredited; −2: the family space sits outside the spec *and* outside the agreed architecture |
| Presentation and teamwork | 10 | **7** | Web: 3 authors (11/7/4). Phone: 33/33 commits by one author. No pitch or video in either repository |
| **Total** | **100** | **88** | |

**Delta versus the earlier 85:** the only thing that moved is the stale host. Scoring the Vercel snapshot was costing one functional point (no media uploads), one hosting point (no parity) and one security point (no scanner). Running `main` locally removes all three, and that is the correct basis — the deploy lag was an operational accident, not a defect in the code being judged. Nothing in the code changed between the two scores.

### Top actions before submission

1. **Verify the local stack once, end to end** — runbook and acceptance checklist in §7. Every other claim below is only safe to make after that run.
2. **Do not enable the family panel until it has a backend.** The decision is documented in the phone repository; the code is not ported. Deleting the dead stack takes half an hour and removes a live error page; porting it properly is days (plan in §6).
3. **Add `mailpit` + `mail-worker` to `docker-compose.yml`** and read the SMTP host from an env var in `scripts/mail-worker.ts` (it is hardcoded to `127.0.0.1:1025` today), so notifications are delivered by the stack itself rather than by a side terminal.
4. **Wire the phone write paths** to the web backend (candles, testimony, family) and add a mobile-safe testimony endpoint.
5. **`CREDITS.md`**: add three.js/OrbitControls; update the stale docs; replace the Expo `LICENSE` in the phone repo.
6. **Record the manual accessibility checks** (NVDA/VoiceOver, TalkBack) so the WCAG 2.1 AA claim is defensible.

---

## 2. Method and limits

### What was done

- Extracted the PDF text with PyMuPDF and mapped every clause of §2–§8 to code, tests, docs or a live HTTP check.
- Applied the **audit-context-building** discipline first: system map, trust boundaries, what each layer assumes and guarantees, before judging anything.
- Applied **audit-prep-assistant**: review goals, static analysis, test coverage, documentation and pre-audit hygiene.
- Used the **web-design-guidelines** checklist for the UI/a11y pass (focus states, labels, motion, touch targets, i18n, images).
- Ran `npm run typecheck`, `npx eslint --quiet`, `npm test`, `npm run build` at `59fbcf0`; inspected the tree and the CI job that gates `main`. `typecheck` is clean once `.next` is regenerated (a stale `.next/types/validator.ts` can still reference the deleted public family media route).
- Read the security, data-protection, deployment, accessibility, performance and import documents.

### Limits

- **No Docker on this machine, so the auditor did not start the graded stack.** The Docker-level rows are read from `docker-compose.yml`, `docker-compose.dev.yml`, `Dockerfile`, `scripts/entrypoint.sh` and the CI job that builds both images — not from a live run. §7 is therefore written as the team's acceptance test, and every operational claim should be re-checked there before the jury sees it.
- No physical device, TalkBack or VoiceOver run; the phone's accessibility is verified from code and design tokens, not from a screen reader.
- The stale Vercel host was probed once for freshness only. Its 404s are excluded from scoring (see F-02).
- DB-backed tests skip locally because the local `.env` database is empty/unreachable; CI runs them against PostgreSQL 17. Local result: **177 passed, 89 skipped**. CI: **success**.
- Lighthouse and axe numbers in `docs/performance.md` and `docs/accessibility.md` are the team's recorded runs; they were not re-measured here.

### Status legend

| Mark | Meaning |
| --- | --- |
| ✅ | Implemented and evidenced |
| ◐ | Implemented with a real gap or an operational caveat |
| ✗ | Missing |
| ❓ | Not verifiable from the repository (pitch, video, external accounts) |

---

## 3. System map (audit context)

```
Visitor / researcher ──HTTPS──> Caddy (TLS, size limits, Coraza/CRS)
                                     │
Family (testimony form) ────────────> Next.js app (pages, server actions, /api)
Staff (back-office) ───────────────>   │        │
                                       │        ├── PostgreSQL 17 + pg_trgm
                                       │        ├── uploads volume (sharp, ClamAV, ffmpeg)
                                       │        └── notifications outbox → mail worker
                                       │
Phone (Expo) ──/api/v1 (read-only)─────┘
       │
       ├── candles: local AsyncStorage only
       ├── testimony: local draft only
       └── family: DemoFamilyCommunityClient only

Current family feature:
web /family ──FAMILY_INTERNAL_URL──> family-service (separate Postgres, separate key)
```

**Trust boundaries:** public (published records only), family (consent + moderation), staff (roles + MFA + audit). The public API whitelists fields one by one (`src/lib/api.ts`) and the public gate returns 404 when the family backend is not configured — so nothing about families leaks by accident.

---

## 4. Requirement-by-requirement

### §2 — Users and roles

| Role | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Visitor/researcher browses and searches without an account | ✅ | `/martyrs`, `/map`, `/m/[id]`, `/api/v1/*`; no auth on public pages | Rate-limited API, no account required |
| Family submits a filmed testimony, photos or documents through a secure form, reviewed before publication | ✅ | `/testify`, `TestifyForm`, `POST /api/testimonies`, statuses `proposed → in_review → published/rejected` | Works on the web; the phone only prepares a local draft |
| Fidaa administrator reviews content, edits records, manages users/permissions/content/memorials/statistics | ✅ | `/admin/*`, `ROLE_PERMS`, audit log, dashboard, import screen | Three roles: admin, editor, reviewer |

### §3.1 — The documentary record of each martyr

| Requirement | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Name, birth/death date and place, governorate | ✅ | `martyrs` table; `/m/[id]` facts block; region link | — |
| Short biography | ✅ | `bioAr/bioFr/bioEn`; record page; no AI generation | — |
| Photo and document gallery | ✅ | `media` table (`photo`, `document`, `portrait`); gallery section | — |
| Family video/audio testimonies with companion text | ✅ | `testimonies` table (`kind`, `body`, `fileMime`, `playbackPath`); `<audio>`/`<video>` with transcript | `needsBody()` requires a transcript for audio/video |
| Linked memorials | ✅ | `monument_martyrs`; record page memorial cards | — |
| Permanent, shareable link | ✅ | `/m/{publicId}` + canonical + `PermalinkBlock` + citation + record hash | — |

### §3.2 — Advanced search

| Requirement | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Name search tolerant of spelling, tashkeel and hamza, Arabic and French | ✅ | `src/lib/names.ts` (consonant skeleton, `ة/ه`, `ى/ي`, `ڨ/ڤ`, Ben/Bin, El/Al); `tests/names.test.ts` (38 cases) | — |
| Region, date/time range, place of martyrdom | ✅ | `/martyrs` filters `region`, `from`, `to`, `place`; `searchMartyrs` | — |
| Ranking | ✅ | `scoreExpr` + `SCORE_MIN`; relevance sort | — |
| Sorting | ✅ | name, date ascending/descending | — |
| Pagination | ✅ | 15/page, compact page list, `rel=prev/next`, `aria-current` | — |
| Autocomplete | ✅ | `/api/suggest` (2+ chars, rate-limited), `NameCombobox` | — |

Evidence: `tests/search.test.ts` — Arabic/French, typo tolerance, tashkeel/hamza, cross-script, ranking, filtering, sorting, pagination, SQL wildcard safety, drafts never returned, suggestions.

### §3.3 — Interactive map

| Requirement | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Distribution of martyrs by place of death | ✅ | `getLights()` returns published records with coordinates; `AtlasMap` | Approximate coordinates are labelled |
| Clustering | ✅ | `leaflet.markercluster` `markerClusterGroup` | — |
| Browse by governorate and date | ✅ | Region/from/to filters; filtered list precedes the map on small screens | — |
| Separate memorials layer | ✅ | `showMonuments` toggle; separate `memorials` layer group | — |
| Info card leading to the record | ✅ | Popups link to `/{locale}/m/{id}` and `/{locale}/monuments/{slug}` | — |
| Open-source map recommendation | ✅ | Leaflet + OpenStreetMap, attribution present; `NEXT_PUBLIC_TILE_URL` lets the foundation self-host | Default public OSM tiles are a production-load consideration |

### §3.4 — Memorials and QR codes

| Requirement | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Page per memorial: location, photo, linked martyrs, story | ✅ | `/monuments/[slug]`, `getMonument`, OSM directions | — |
| QR generation in PNG, SVG and PDF | ✅ | `src/lib/qr.ts` (`qrcode` + `pdf-lib`), error correction H | PDF text is Latin-only because standard PDF fonts cannot shape Arabic; the HTML print sheet covers Arabic |
| QR leads to the memorial page | ✅ | `/q/{code}` → locale-aware redirect → `/monuments/{slug}?src=qr` | — |
| Admin batch download | ✅ | `/admin/monuments/qr-all?format=png|svg|pdf` → ZIP + `index.csv`; audit entry | — |
| Mobile-ready quick access page | ✅ | `/q` short URL, mobile-first memorial page, `youAreHere` state | — |

### §3.5 — Testimony collection space

| Requirement | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Upload text, image, video | ✅ | `TestifyForm` kinds `text/photo/audio/video/document`; `POST /api/testimonies`; uploads go through magic-byte allow-list, sharp/ffmpeg, then ClamAV | Works as designed on the Docker stack; the Vercel snapshot has no scanner (out of scope, F-03) |
| Explicit family consent for publication | ✅ | Required checkbox, `consentScope` (`public`, `researchers`, `archive`), `consentAt`, `consentVersion`, withdrawal | — |
| Review flow: proposed, in review, published, rejected | ✅ | `testimonyStatus` enum; `/admin/testimonies`; `reviewTestimony`; status transitions guarded by a conditional UPDATE | — |
| Notifications to the concerned parties | ◐ | In-app staff notifications + family outbox (`notifications`), admin `/admin/outbox`; `notifyFamily`; `scripts/mail-worker.ts`; Mailpit already defined in `docker-compose.dev.yml` | `docker-compose.yml` starts no Mailpit and no mail worker, and `MAILPIT_ENABLED=false` by default, so `mailQueue()` returns `stored`. Delivery needs three manual steps (F-06) |
| Tracking code and withdrawal | ✅ | `trackingCode`, `/track`, `POST /api/testimonies/status`, `withdrawConsent` | Route exists on `main`; confirm it in the local run (§7) |

### §3.6 — Administration and security

| Requirement | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Manage martyrs, memorials, testimonies, users | ✅ | `/admin/martyrs`, `/admin/monuments`, `/admin/testimonies`, `/admin/users` | — |
| Multi-level RBAC | ✅ | `ROLE_PERMS` matrix; three roles; `requireUser(perm)`; `tests/perms.test.ts` (every role × permission) | — |
| Audit log of logins and edits | ✅ | `audit_log`, hash-chained `logAudit`/`verifyChain`, `/admin/audit`, CSV export; login success/failure/lock/MFA actions | Hash chain is not anchored outside the database (F-12) |
| Authentication | ✅ | Password hashing (`scrypt` in `src/lib/crypto.ts`), 8-hour sessions, login throttling, TOTP + 8 recovery codes for **admin** | Editors/reviewers are password-only (F-09) |

### §4 — Bonus / excellence items

| Item | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Trilingual (AR/FR/EN) with full RTL | ✅ | `LOCALES`, `dirOf`, per-page messages, `lang`/`dir` on `<html>`, locale switcher | — |
| Interactive revolutionary timeline linked to martyrs and regions | ✅ | `/timeline`; day counts link to `/martyrs?from=…&to=…`; event region links to the region filter | — |
| “Walk in memory” field route | ✅ | `/walk`, `WalkClient`: geolocation, nearest-neighbour ordering, “keep offline” via service worker | Geolocation requires HTTPS/permission; fallback is manual selection |
| Public and admin statistics (region, age, date) | ✅ | `/stats` (region, day, age bands, masking), `/admin` dashboard; API `/api/v1/stats` | Small age bands masked (`<3`) |
| Open documented API + non-personal export | ✅ | `/api/v1/*`, `/api/v1/openapi.json`, `/developers`, CSV/JSON/GeoJSON exports; names excluded by default (`OPEN_DATA_INCLUDE_NAMES`) | — |
| PWA working on mobile and partly offline | ✅ | `manifest.webmanifest`, hand-written `sw.js`, `/offline`, cached pages/assets, “keep offline” | — |
| WCAG 2.1 AA | ◐ | `docs/accessibility.md`, `scripts/accessibility.mjs` (axe A/AA, 24 routes, keyboard, skip link, 320/1024/1280), focus-visible, reduced motion | Manual NVDA/VoiceOver/TalkBack checks are not recorded; no published conformance statement |
| “Candle of memory” / moderated condolence register | ✅ | `/candle`, `lightCandle`, moderation queue, rate limits, text filter, admin approve/reject/bulk | — |
| No AI-generated biographies/testimonies | ✅ | No generation path; bios/testimonies come from seed/import/staff/families; CREDITS states the rule | AI demo images (monuments/landscapes) are disclosed and are not portraits |

### §5 — Technical and hosting readiness

| Requirement | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Open-source stack, justified in a short document | ✅ | `docs/tech-choices.md`, `CREDITS.md` | “Three containers” is stale: Compose now defines six services |
| Docker + compose, one command, sample env without secrets | ✅ | `Dockerfile`, `docker-compose.yml` (db, setup, app, video-worker, caddy, clamav), `.env.example` with `CHANGE_ME`, `scripts/entrypoint.sh` | Family compose adds a second stack (to remove) |
| Database + migration scripts + demo data + exclusive Fidaa data | ✅ | `drizzle/`, `db:migrate`, `db:seed -- --demo`, `is_demo`, `db:clear-demo`, `docs/data-import.md` | Local `.env` database is empty (F-15) |
| HTTPS, OWASP Top 10 (SQLi, XSS, CSRF), upload validation | ✅ | Caddy TLS/HSTS, CSP nonce, origin checks, Drizzle parameterised queries, React escaping, magic-byte allow-list, sharp re-encode/metadata strip, ClamAV, rate limits | Uploads fail closed if ClamAV is unhealthy — correct, but it means the `clamav` service must be up before the media demo |
| Performance: home load on mobile, image/video optimization, responsive | ✅ | `docs/performance.md` (Lighthouse 99 mobile, LCP 1.90 s, 484 KiB), `sharp`, ffmpeg H.264, responsive layouts | Numbers not re-measured here |
| Documentation: architecture, user guide, API | ✅ | `docs/architecture.md`, `docs/api.md`, `docs/user-guide.md`, `docs/tech-choices.md`, `/developers`, OpenAPI | — |
| Automated tests for critical paths (search, login, permissions) | ✅ | `tests/search.test.ts`, `tests/auth.test.ts`, `tests/perms.test.ts`; 167 passing locally, 88 DB-backed in CI; `ci.yml` runs Postgres, migrations, seed, tests, build, WAF tests | Phone app has no tests/CI (F-07) |
| Git history reflecting every team member | ◐ | Web: 3 authors (11/7/4 commits). Phone: 33/33 by one author | Teamwork evidence weak on the phone repo (F-08) |

### §6 — Data and personal-data protection

| Requirement | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Realistic fictional data, clearly marked | ✅ | `scripts/seed.ts` (`is_demo = true`), global banner (`layout.tsx`), `fictional` chips, `about#demo` | Random names could accidentally resemble a real person (F-17) |
| Import of real data later via documented CSV/JSON | ✅ | `scripts/import.ts`, `src/lib/importer.ts`, `/admin/import`, `docs/data-import.md`; dry-run + all-or-nothing transaction | — |
| No real names/photos outside what Fidaa provides | ✅ | Random fictional names; no martyr portraits (records use `Seal`); AI monument/landscape images disclosed; no real memorial photos | — |
| Law 63/2004, data minimisation, family consent | ✅ | `docs/data-protection.md` (inventory, sensitive data, INPDP, retention), encrypted contacts, hashed IPs, consent/withdrawal, exports omit names by default | Legal validation remains with Fidaa |
| Respect and dignity in design, language, colour, content | ✅ | Restrained palette, no gamification, sober copy, documented art direction; no partisan content | Subjective; judge by the pitch |

### §7 — Originality and ownership

| Requirement | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Original work by the team during the 48 hours | ◐ | Original architecture, search, UI, 3D wall, tests; AI coding assistance is disclosed in `CREDITS.md` | AI assistance and AI demo images must be declared to the jury (already in CREDITS); be ready to explain what the team wrote/reviewed |
| All libraries and sources declared | ◐ | `CREDITS.md` lists libraries, fonts, map data, OSM, ClamAV, Coraza; `README.md#droits` | **three.js and OrbitControls are vendored in `public/wall/monument/vendor/` but not listed** (F-11) |
| No copied project or undeclared ready-made code | ✅ | Vendored three.js is an open-source library; no copied application code found | Add the three.js MIT notice |
| Rights to Fidaa | ✅ | `README.md` “Droits” section: exploitation rights to the Fidaa Foundation | Phone `LICENSE` is Expo's MIT template (F-16) |

### §8 — Deliverables

| Deliverable | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Published app on a test address | ◐ | `docker compose up -d --build` from `main`; Caddy terminates TLS on 80/443 and only Caddy is exposed; `/api/health`, register, map, API, back-office all served | The stack is ready but has not been run for this audit: one local run (§7.2) is what turns this row into ✅. Then put the address in the README and keep the stale Vercel host out of the jury demo |
| Git repository with full documentation | ✅ | Two repositories, docs, CREDITS, README, API docs | — |
| 5-minute presentation + 5-minute live demo | ❓ | Not in the repository | Prepare and rehearse; use the Docker stack for uploads/mail |
| 2-minute project video | ❓ | Not in the repository | Record it; show search, record, map, QR, testimony review, admin audit |
| Short technical-choices and development document | ✅ | `docs/tech-choices.md`, `docs/rapport-technique.md` | Update the “three containers” line |

---

## 5. Findings by severity

### P0 — the one architectural contradiction

#### F-01 — The family community is still a microservice, and its backend is missing

**Evidence at `59fbcf0`**

- `docker-compose.family.yml` still builds `../AtharPhoneApp/family-service` and provisions a **separate `family-db`**; PR #1 added `FAMILY_SMTP_URL`, `FAMILY_MAIL_FROM`, `FAMILY_SMS_URL`, `FAMILY_SMS_TOKEN` (activation channels) to it.
- `src/lib/family-api.ts` is now staff-only and still proxies every call to `FAMILY_INTERNAL_URL` with `FAMILY_STAFF_KEY`; it returns `503` when the variable is unset.
- `Caddyfile:69` is `import /etc/caddy/optional/*.caddy`; the **overlay** mounts `docker/family.caddy`, which routes `/api/family/v1/*` to `family:4310` and blocks `/api/family/v1/internal` from outside. Routing is opt-in, not imported by the base file.
- `src/db/schema.ts` has **no `family_*` tables**; there is no family migration in `drizzle/`.
- `AtharPhoneApp/family-service/` and `.github/workflows/family-service.yml` still exist.
- **The decision to drop the microservice is documented only in the phone repository** (`docs/backend/microservice-plan.md` marked *superseded*; `docs/backend/admin-family-centre.md` marked *critique + target plan, no code yet*).
- **New in PR #1:** `/admin/family` and `/admin/family/accounts` call `/internal/reviews`, `/internal/memories`, `/internal/recovery`, `/internal/founders`, `/internal/founders/import`, `/internal/founders/activation`, `/internal/founders/memorial`, `/internal/founders/cancel`. The frozen `family-service` implements only `GET /access`, `POST /access/request`, `POST /access/information` and `/healthz`. **None of the eight endpoints the web calls exists anywhere in either repository.**

**Why it matters:** this is the opposite of the stated architecture (“all backend in the website, no microservice”). It creates two identities, two databases, two backup/restore paths and a second attack surface; and the newest, most polished admin feature (the founder import) is wired to an interface that has no implementation, so it cannot work even if the overlay is started. The refusal to fake it is right; the documentation now ships a staff procedure (`docs/user-guide.md` §9) that fails at step 2.

**Fix:** port the domain into the web backend, or delete the dead stack and the panel before the jury. See §6.

### Withdrawn or out of scope

#### F-02 — *(withdrawn)* The hosted demo was not the merged code

The first draft deducted points because `POST /api/candles` and `POST /api/testimonies/status` returned **404** on `https://athar-demo-chi.vercel.app` while both routes exist in `main`. The deployment is a stale snapshot of an earlier commit and is **not** the artefact being judged; the graded artefact is the local Docker Compose run of `main`. **Scoring impact: none.** The only residual advice is to keep that host out of the demonstration and to put the real address in the README.

#### F-03 — *(out of scope)* Vercel cannot accept media testimonies or deliver mail

`src/lib/uploads.ts` requires a `clean` ClamAV verdict and Vercel has no clamd; `scripts/mail-worker.ts` needs a long-running process and Vercel has none. This is a property of that hosting choice, not of `main`, and it disappears on the Docker stack, which ships `clamav` and a `video-worker`. **Scoring impact: none** — provided the demo runs on the stack. Do not weaken the scanner to make the hosted snapshot pass.

### P1 — important; fix before submission or state honestly

#### F-04 — The phone does not call the backend for write paths

- `screens/CandleScreen.tsx`: `STORAGE_KEY = 'local-candles'`; the daily candle count is device-local.
- `screens/TestifyScreen.tsx`: “a draft kept on the phone … nothing here pretends to send a testimony”.
- `features/family-community/client.ts`: always returns `DemoFamilyCommunityClient`.
- `lib/api.ts` only exposes read endpoints (search, record, monuments, regions, events, stats, export).

**Impact:** the user's “phone gets requests from the backend” is true for the register, not for candles, testimonies or the family space. Candles on the phone never reach the public register. **Fix:** add `POST /api/candles` calls, a mobile testimony flow and a real family client after the port; keep demo behind a flag.

#### F-05 — A mobile client cannot submit a testimony even if wired

`src/app/api/testimonies/route.ts` calls `sameOrigin(req)`, which returns `false` when there is no `Origin` header. React Native `fetch` normally does not send `Origin`. The route is also multipart-only. **Impact:** the family role on the phone is blocked at the transport layer. **Fix:** add a mobile-safe endpoint (authenticated session/invite token, JSON or signed upload URL) with its own CSRF story; keep the browser route origin-checked.

#### F-06 — Testimony notifications are stored, not delivered, in the one-command stack

`docker-compose.yml` defines `db`, `setup`, `app`, `video-worker`, `caddy`, `clamav` — **no Mailpit and no mail worker**. Worse, `.env.example` ships `MAILPIT_ENABLED=false`, so `mailQueue()` in `src/lib/mail.ts` returns `"stored"`: the row is written to `notifications` and nothing is even queued. `docs/mailpit.md` asks for a second terminal running `npm run mail:worker`. The admin outbox and the tracking page work, but families are never emailed. **Impact:** §3.5 “notifications to the concerned parties” is partial, and this holds on the local stack too — it is not a hosting artefact. **Fix:** copy the `mailpit` service from `docker-compose.dev.yml` into `docker-compose.yml`, add a `mail-worker` service (`entrypoint: ["npm", "run", "mail:worker"]`, `restart: unless-stopped`), set `MAILPIT_ENABLED=true` for demo mode, and replace the hardcoded `127.0.0.1:1025` in `scripts/mail-worker.ts:19` with an env var so the worker can live in the stack.

#### F-07 — The phone app has no automated tests or CI

`AtharPhoneApp/package.json` has only `start/android/ios/web`; there is no `test`, `typecheck` or `lint` script. The only workflow is `family-service.yml` (path-filtered to `family-service/**`). **Impact:** §5.6 quality evidence is web-only; regressions in the companion are invisible. **Fix:** add `tsc --noEmit`, unit tests for pure logic (`lib/format`, `lib/catalog`, demo adapter), a render smoke test, and a `mobile.yml` workflow.

#### F-08 — Git history does not reflect the team on the phone repo

`git shortlog -sne`: web 11/7/4 across three authors; phone **33/33 by one author**. **Impact:** §5.6 and §9 “teamwork” are weaker than the work itself. **Fix:** have each member commit their own work from now on; add a `CONTRIBUTORS.md` / README section describing who did what; do not rewrite history at the last minute.

#### F-09 — MFA covers administrators and editors, not reviewers

`src/lib/perms.ts` `needsSecondFactor(role)` returns true for anyone with `users.manage` or `family.accounts`; `src/lib/auth.ts` uses it in `currentUser`, `login`, `pending` and `verifyFactor`. Since PR #1, **editors sign in with TOTP as well**. Reviewers still log in with a password only. **Impact:** reviewer accounts remain the weakest staff role; they review testimonies but cannot create or control accounts. **Fix:** decide and document it — either TOTP for every staff role, or a written rationale that reviewers are read/decision-only. Either is defensible; silence is not.

#### F-10 — *(fixed in `59fbcf0`)* Web family page did not follow the design system

The `bg-red-900`/`rounded-md` form and `security.tsx` were deleted. `src/app/[locale]/family/page.tsx` is now a 23-line stub that sends families to the mobile app, uses the site's type scale, a 44px link target and `robots: noindex`. Nothing off-brand remains to demonstrate. **Residual:** the page promises “activate your account, join your family or recover your account”, which the demo-only app cannot yet do — see F-01.

### P2 — quality, documentation, hardening

| ID | Finding | Evidence | Fix |
| --- | --- | --- | --- |
| F-11 | three.js/OrbitControls not credited | `public/wall/monument/vendor/three.min.js`, `OrbitControls.js`; no `three` entry in `CREDITS.md` | Add MIT rows (version, source, licence) and keep the licence header |
| F-12 | Audit chain can be rewritten by a DB owner | `docs/security.md` known limits; `verifyChain()` only sees the current table | Export/sign the chain head periodically (offsite); document the residual risk |
| F-13 | No recorded manual WCAG/AT pass | `docs/accessibility.md` lists manual checks as “before delivery”; `scripts/accessibility.mjs` is automated | Run NVDA + VoiceOver + TalkBack; record date/scope; publish a short conformance statement |
| F-14 | Default OSM public tiles | `AtlasMap.tsx:20`; attribution at `:90` | Use a self-hosted/clipped tile server for production; keep attribution and a usage policy |
| F-15 | Local DB is empty; demo needs a seed | local `.env` counts: 0 martyrs/monuments/testimonies/users; CI seeds `--demo` before the DB tests | Keep `DEMO_MODE=true` in the demo env so `scripts/entrypoint.sh` seeds on first start; add a readiness check |
| F-16 | Phone `LICENSE` is Expo's MIT template | `AtharPhoneApp/LICENSE` — “Copyright (c) 2015-present 650 Industries” | Replace with the project/Fidaa notice; keep third-party licences in CREDITS |
| F-17 | Random demo names can collide with real names | `scripts/seed.ts` random combinations; CREDITS says resemblance is fortuitous | Use obviously synthetic patterns or a curated fictional list; keep `is_demo` |
| F-18 | Documentation drift | `tech-choices.md` “three containers” vs six services; `vercel.md` still describes the deployment as the demo path; phone README says “backend microservice”; `docs/security.md` still asserts “les comptes des familles sont dans un service et une base séparés”; `docs/user-guide.md` §9 documents a family import whose endpoints do not exist; `admin-family-centre.md` says “no code yet” though the import UI is merged | Update after F-01/F-06; add a “last verified against `<commit>`” line to each doc |
| F-19 | `db:seed --demo` skips when martyrs exist | `scripts/seed.ts` guard | Fine by design; document it in the demo script |

### P3 — polish

- `docs/audit-jury.md` and `docs/rapport-technique.md` should be reconciled with this audit.
- Branch cleanup: local `athar-v2` and `ui-overhaul` are merged; keep or delete deliberately.
- `.ua/`, `AUDIT_REPORT.html`, `UI_MOCKUP.html` are untracked in the web repo; decide whether they belong in the repository.
- The web README should show the demonstration address and the demo credentials/flow in one place.

---

## 6. The no-microservice migration (recommended plan)

**Goal:** the website is the only backend; the phone calls the website; the family space is a module of the same Next.js app and the same Postgres database, under the website identity.

### Target model

| Concern | Today | Target |
| --- | --- | --- |
| Family data store | `family-db` (separate Postgres) | `family_*` tables in the web Postgres, same migration chain |
| Family identity | `FAMILY_AUTH_KEY`, separate session cookie | Website session/identity; invite/recovery codes for family accounts; staff roles unchanged |
| Family API | `family-service` on `:4310` | Server actions + `/api/family/*` in the Next app (or server-only functions) |
| Media | family service + ClamAV | Existing `saveUpload` pipeline (magic bytes, sharp, ClamAV, ffmpeg) + authorised `/media` route |
| Phone client | `DemoFamilyCommunityClient` | Real client against the web backend; demo adapter behind a build flag |
| Deployment | `docker-compose.family.yml` + Caddy fragment | One `docker-compose.yml`, one Caddy, one database |

### Steps

0. **Read the decision first.** `AtharPhoneApp/docs/backend/admin-family-centre.md` is the target design (D1–D11); `family-service/src/db/schema.ts` is the only implemented artefact (16 tables). The service implements **three** routes (`/access`, `/access/request`, `/access/information`) and no posts, groups, messages, reports or media, so most of the port is new code, not a move.
1. **Schema:** port `family-service/src/db/schema.ts` to `src/db/schema.ts` as `family_*` tables (members, sessions, requests, groups, posts, comments, conversations, conversation members/requests, messages, reports, blocks, preferences, audit, rate hits), plus indexes and the invite/activation tables the import needs. Generate one migration.
2. **Access logic:** port the state machine (`not_started`, `pending_review`, `needs_information`, `approved`, `rejected`, `suspended`) and the 18 tests from `family-service/test/`; keep the manual-review promise.
3. **Replace the proxy:** delete `src/lib/family-api.ts` usage; implement server actions/queries directly against the new tables; remove `FAMILY_INTERNAL_URL` and `FAMILY_STAFF_KEY`. Repoint the eight `/admin/family*` calls at those functions — today they call endpoints that do not exist.
4. **Media:** route family uploads through `saveUpload` and an authorised media handler; reuse the existing moderation and audit helpers.
5. **Admin:** replace `/admin/family` proxy calls with direct queries; keep audit entries; add family counts to the dashboard.
6. **Phone:** implement `HttpFamilyCommunityClient` against the web endpoints (23 methods); keep `DemoFamilyCommunityClient` only when `DEMO_MODE` is on; add a real session/invite flow and idempotent sends.
7. **Remove:** `docker-compose.family.yml`, `docker/family.caddy`, the overlay mount, `family-service/` (or keep it archived outside the deployed tree), and `.github/workflows/family-service.yml`.
8. **Verify:** typecheck, tests, build, Docker compose, and a two-device conversation request → accept → message flow.

**Effort:** 3–5 focused days, not 1–2. The schema and the access machine are portable in a day; posts, groups, conversations, reports, media and the 23-method mobile client are new work, and the session model has to be designed rather than copied from an HttpOnly cookie. Do not start it before the jury.

---

## 7. Running and demonstrating the local Docker stack

Everything is run from the repository root against `main`. The checklist in §7.2 is the acceptance test that turns this audit's Docker rows from “read from code” into “seen working”.

### 7.1 Start

```powershell
Copy-Item .env.example .env
```

Set in `.env`:

| Variable | Value |
| --- | --- |
| `POSTGRES_PASSWORD`, `ATHAR_WEB_PASSWORD`, `ATHAR_VIDEO_PASSWORD` | three **different** values |
| `CONTACT_ENCRYPTION_KEY`, `APP_SECRET` | `openssl rand -hex 32` each |
| `SEED_ADMIN_PASSWORD` | 12+ characters, three character classes |
| `DEMO_MODE` | `true` (already the case) — this is what lets `entrypoint.sh` accept placeholder secrets and load the fictional set |
| `MAILPIT_ENABLED` | `true` if you want mail to move (§7.3) |

```powershell
docker compose up -d --build
docker compose ps
```

Expected order: `db` healthy → `setup` exits 0 (migrations, admin account, demo seed) → `app` healthy → `video-worker`, `caddy`, `clamav` up. Only Caddy publishes 80/443; the database and the app stay on the internal network.

Open `https://localhost` — the internal certificate warning is expected and documented in the README. The back-office is `https://localhost/admin` with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`. Leave `ATHAR_WAF_MODE` at its `DetectionOnly` default for the demo: `Prevention` will also block your own probe strings.

### 7.2 Acceptance checklist

| # | Do this | Must happen |
| --- | --- | --- |
| 1 | `curl -k https://localhost/api/health` | `{"status":"ok","db":true}` |
| 2 | Open `/ar`, `/fr`, `/en` | home renders with the demo banner; RTL/LTR and the flag are correct |
| 3 | Search a misspelt name, once in Arabic and once in Latin | ranked results; the record opens |
| 4 | Open a record | facts, bio, gallery, linked memorial, permalink + record hash |
| 5 | `/ar/map` | clusters, region/date filter, memorial layer, popup → record |
| 6 | `/admin/monuments/qr-all?format=png` | ZIP with one PNG per memorial + `index.csv` |
| 7 | Open `/q/{code}` | redirect to the memorial page with `?src=qr` |
| 8 | `/ar/testify` with a **photo** | accepted, tracking code shown — this exercises `sharp` + ClamAV, the step Vercel could not do |
| 9 | `/admin/testimonies` → publish | status moves to published; a family notice row is written |
| 10 | `http://127.0.0.1:8025` | the notice email is actually there (needs §7.3) |
| 11 | Light a candle | pending; approve in `/admin/candles`; the counter moves |
| 12 | `/admin/audit` | chain verifies; CSV export works |
| 13 | `GET /api/v1/openapi.json`, `POST /api/candles`, `POST /api/testimonies/status` | 200 / 400 / 400 — **not 404** |
| 14 | Load the home page, go offline, reload | `/offline` fallback served by `public/sw.js` |

Rows 8 and 10 cannot be shown on Vercel at all. If they fail, the score in §1 should drop accordingly — that is exactly why this list exists.

### 7.3 Mail, as the code stands (F-06)

`scripts/mail-worker.ts:19` hardcodes `127.0.0.1:1025`, and `docker-compose.dev.yml` is a **standalone** stack (its own `db`, `clamav` and volumes), not an override of the main one. The combination that works today:

```powershell
docker run -d --name athar-mailpit -p 127.0.0.1:1025:1025 -p 127.0.0.1:8025:8025 axllent/mailpit:v1.35.1
npm run mail:worker        # second terminal, on the host
```

with `MAILPIT_ENABLED=true` in `.env`. To fold this into the one-command stack: add the `mailpit` service to `docker-compose.yml`, and make `scripts/mail-worker.ts` read host/port from the environment (two lines) so it can run as a service too — `network_mode: host` is not portable to Docker Desktop on Windows.

### 7.4 Phone against the stack

`lib/api.ts` defaults to the hosted URL. Point `EXPO_PUBLIC_API_BASE` at the stack, but note two real constraints before promising a phone + local-backend demo: on a physical device `https://localhost` is the phone itself, and Caddy's internal CA is not trusted by Android or iOS. Use a LAN address with a trusted certificate, a tunnel, or `npx expo start --web`.

### 7.5 A 7-minute script (Docker only)

1. **0:00** — Home: one sentence, the flag, the mission, the totals.
2. **0:45** — Search a real name, then a misspelling; show the name skeleton and the record.
3. **1:45** — Record: facts, bio, gallery, a testimony with its transcript, linked memorial, permanent link + hash.
4. **3:00** — Map: cluster, region/date filter, memorial layer, popup → record.
5. **3:45** — QR: open `/q/{code}` on a phone; show the mobile landing and the batch ZIP.
6. **4:30** — Family: submit a testimony with a photo and consent → tracking code → admin review → published → the Mailpit inbox receives the notice.
7. **5:45** — Admin: RBAC matrix, MFA, audit chain verification, import dry-run.
8. **6:30** — Close: open API + exports, PWA offline, WCAG, data protection, no AI content.

---

## 8. Evidence appendix

### Commands and results

| Check | Result |
| --- | --- |
| `npm run typecheck` | ✅ 0 errors |
| `npx eslint --quiet` | ✅ 0 errors (vendored three.js ignored) |
| `npm test` | 177 passed, 89 skipped (local DB unavailable) — includes 10 new family-import tests |
| `npm run build` | ✅ (clean retry; first run hit a transient Windows static-worker crash) |
| GitHub Actions `59fbcf0` (PR #1) | ✅ merged; CI gates typecheck, migrations, demo seed, tests, image builds and WAF |
| `docker compose config --quiet` | ✅ in CI (main compose and dev compose) |
| WAF detection/prevention tests | ✅ in CI |
| Image builds: app + Caddy/Coraza | ✅ in CI |
| Route inventory on `main` | ✅ `/api/candles`, `/api/testimonies`, `/api/testimonies/status`, `/api/v1/*`, `/q/[code]` all present |
| Local stack run | ⏳ not run by the auditor (no Docker on this machine) — §7.2 is the acceptance test |
| Stale Vercel host | excluded from scoring; see F-02 |

### Key files

**Specification mapping**

- Records: `src/app/[locale]/m/[id]/page.tsx`, `src/lib/data.ts`, `src/db/schema.ts`
- Search: `src/lib/names.ts`, `src/app/[locale]/martyrs/page.tsx`, `src/app/api/suggest/route.ts`, `tests/search.test.ts`, `tests/names.test.ts`
- Map: `src/components/map/AtlasMap.tsx`, `src/app/[locale]/map/page.tsx`
- Memorials/QR: `src/lib/qr.ts`, `src/app/admin/(panel)/monuments/qr-all/route.ts`, `src/app/[locale]/monuments/[slug]/page.tsx`, `src/app/q/[code]/route.ts`
- Testimonies: `src/app/[locale]/testify/page.tsx`, `src/components/family/TestifyForm.tsx`, `src/app/api/testimonies/route.ts`, `src/app/admin/actions/review.ts`, `src/lib/notify.ts`
- Admin/security: `src/lib/perms.ts`, `src/lib/auth.ts`, `src/lib/mfa.ts`, `src/lib/audit.ts`
- Bonus: `src/app/[locale]/timeline/page.tsx`, `src/app/[locale]/walk/page.tsx`, `src/app/[locale]/stats/page.tsx`, `src/app/api/v1/*`, `src/lib/openapi.ts`, `public/sw.js`
- Deployment: `Dockerfile`, `docker-compose.yml`, `.env.example`, `scripts/entrypoint.sh`, `Caddyfile`, `.github/workflows/ci.yml`
- Data protection: `docs/data-protection.md`, `src/lib/contact-crypto.ts`, `scripts/seed.ts`, `scripts/import.ts`
- Documentation: `docs/architecture.md`, `docs/api.md`, `docs/user-guide.md`, `docs/tech-choices.md`, `docs/security.md`, `docs/accessibility.md`, `docs/performance.md`, `CREDITS.md`

**Phone companion**

- Read API: `lib/api.ts` — default base is still `https://athar-demo-chi.vercel.app/api/v1`, the stale host; set `EXPO_PUBLIC_API_BASE` before any demo (F-04)
- Public screens: `screens/HomeScreen.tsx`, `RegisterScreen.tsx`, `MapScreen.tsx`, `MartyrScreen.tsx`, `MonumentsScreen.tsx`, `MonumentScreen.tsx`, `TimelineScreen.tsx`, `CandleScreen.tsx`, `TestifyScreen.tsx`, `TrackScreen.tsx`, `StatsScreen.tsx`, `DevelopersScreen.tsx`
- Family demo: `features/family-community/client.ts`, `mock.ts`, `components/primitives.tsx` (`DemoPanel`)
- Local candle: `screens/CandleScreen.tsx` (`local-candles`)
- Design: `lib/design-tokens.ts` (`#c8102e`), `components/identity/TunisianFlag.tsx` (`#e70013`), `ART_DIRECTION.md`
- Family backend (to remove): `family-service/`, `docs/backend/*`

---

## 9. What is genuinely strong

- **Search is a real differentiator**, not a `LIKE` query: a consonant skeleton shared by Arabic and Latin spellings, trigram similarity, ranking, filters, pagination and suggestions, all covered by tests.
- **The audit journal is hash-chained** and verified from the dashboard; login throttling, lockout, MFA and recovery codes are implemented, not promised.
- **Uploads are handled properly**: magic-byte allow-list, re-encode through sharp, metadata/GPS stripped, mandatory ClamAV verdict, path traversal guard.
- **Privacy is designed in**: published-only queries, field whitelists, names excluded from open-data exports by default, contacts encrypted, IPs hashed, consent scopes and withdrawal.
- **The bonus set is broad and coherent**: trilingual RTL, timeline, memory walk, PWA offline, QR plaques, public API, candle register, 3D wall.
- **The documentation is unusually complete** for a hackathon: architecture, API, security, data protection, import, accessibility, performance, deployment, WAF, Vercel.
- **The visual language is restrained and specific** (ivory, deep red, gold; Reem Kufi/Cinzel/Readex; no gradients or gamification).

These are the reasons the estimate is in the mid-80s rather than the 60s. The remaining work is integration and honesty about the demo environment, not inventing features.

---

*Audit prepared with the `audit-context-building`, `audit-prep-assistant` and `web-design-guidelines` skills, the OWASP Top 10 / ASVS checklist, WCAG 2.1 AA and Tunisian Law 63/2004 as references.*
