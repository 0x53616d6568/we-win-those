<!--
Athar — jury presentation deck (Markdown / Marp-ready)

How to use:
- Render with Marp, VS Code Markdown Preview, Slidev, or print this file as the presenter handout.
- Each "## Slide N" section is one slide. HTML comments are speaker notes and do not project.
- Replace bracketed placeholders: [names], [demo URL], [video QR], [screenshots].
- Demo vehicle: local Docker stack from web `main` (`2190163`), NOT the stale hosted snapshot.
- Claim discipline: do not present the private family community as live. It is a polished UI/demo
  with a documented port plan; the register, web testimony intake, back office, API and QR chain are the live product.
-->

# Athar — Presentation Deck

Repository state used: web `main` at `2190163`; phone `main` at `5f7defb`.
Companion evidence: `docs/audit-hackathon.md`, `docs/audit-jury-severe.md`, `docs/user-guide.md`, `docs/security.md`, `docs/api.md`.

---

## Slide 1 — Athar أثر

# أثر

## Digital Registry of the Revolution Memory

**A trustworthy, trilingual register of martyrs, memorials and family testimonies — built for Fidaa Foundation.**

[Team names] · [Hackathon / date] · [Demo URL / QR]

*Visual: Tunisian flag (official 2:3, #E70013) beside the Athar wordmark. Product brand red is #C8102E.*

<!-- presenter: 20 seconds. Say the name, the mission, and that this is a working register, not a mock-up. -->

---

## Slide 2 — Why this register must exist

Memory is currently scattered across pages, photos, offices and family memory.

- A researcher needs **one reliable place** to find a person, a place and a story.
- A family needs a **safe way to contribute** — with consent, review and withdrawal.
- Fidaa needs a system it can **operate, audit and hand over**, not a one-week prototype.

**Athar turns fragments into a governed public memory.**

<!-- presenter: 30 seconds. Keep it human: names, families, places. Do not start with technology. -->

---

## Slide 3 — What we built

| Layer | What the jury can see |
|---|---|
| Public register | Search, record pages, map, memorials, timeline, statistics |
| Family contribution | Web testimony form with consent, media upload, tracking code, withdrawal |
| Memorial access | QR plaques (PNG/SVG/PDF), batch ZIP, short `/q/{code}` landing |
| Staff back office | RBAC, moderation, import, audit journal, dashboards |
| Open platform | `/api/v1`, OpenAPI 3.1, CSV/JSON/GeoJSON exports, PWA |

**One register. Four audiences: visitors, researchers, families, staff.**

<!-- presenter: 25 seconds. This is the map for the next five minutes. -->

---

## Slide 4 — One martyr, one trustworthy record

Every record brings together:

- identity, dates and places — birth, death, governorate;
- a short biography in Arabic, French and English — **no AI-generated biography**;
- photo/document gallery and family audio/video testimony with transcript;
- linked memorials and a permanent, shareable URL: `/{locale}/m/{publicId}`;
- a record hash so the published page can be cited and checked.

*Visual: one record page — facts block, gallery, testimony, memorial card, permalink.*

<!-- presenter: 35 seconds. Open the record live. Point at the permalink and hash: permanence is a feature. -->

---

## Slide 5 — Search that understands Tunisian names

A family may spell a name in Arabic or Latin script, with or without vowels, hamza, tashkeel, or with `ة/ه`, `ى/ي`, `ڨ/ڤ`, Ben/Bin, El/Al variation.

Our search uses:

- a **consonant name skeleton** shared across Arabic and Latin spellings;
- trigram similarity with a relevance threshold;
- filters for region and date/place of martyrdom;
- sorting, pagination and rate-limited autocomplete (`/api/suggest`);
- **38 name-normalisation test cases**.

**Demo line:** “We do not ask families to guess the spelling the archive prefers.”

<!-- presenter: 40 seconds. Search a correct name, then a misspelling, once in Arabic and once in Latin. This is our strongest technical moment — slow down here. -->

---

## Slide 6 — The territory of memory: interactive map

- Published records plotted by place of martyrdom, with approximate coordinates clearly labelled.
- Clustering keeps dense areas readable on mobile and desktop.
- Filter by governorate and date; switch to the **memorials layer** for stones and sites.
- Every marker opens an info card that leads to the record or memorial page.

*Visual: `/ar/map` with cluster, filters and one popup open.*

<!-- presenter: 30 seconds. Filter once, open one popup, click through to the record. -->

---

## Slide 7 — QR plaques that survive the outdoors

A plaque next to a memorial should still work after years of sun and damage.

- QR targets are short and language-neutral: `/q/{code}` → memorial page.
- **Level-H error correction** keeps codes readable with substantial damage.
- Admin batch download: PNG / SVG / PDF + `index.csv` inside a ZIP, audit-logged.
- PDF standard fonts cannot shape Arabic correctly, so we ship an **HTML print sheet** for Arabic memorial text and disclose the limit.

*Visual: batch ZIP contents + one scanned QR landing.*

<!-- presenter: 30 seconds. Scan with a phone if the room allows; otherwise show the redirect. -->

---

## Slide 8 — Families contribute through a governed web journey

1. Choose text, photo, audio, video or document — with companion text/transcript for media.
2. Give **explicit consent** and choose scope: public, researchers, or archive.
3. Receive a **tracking code**; consent can later be withdrawn.
4. Staff review: `proposed → in_review → published / rejected`.
5. Uploads are validated by magic bytes, re-encoded, stripped of metadata/GPS, and require a clean ClamAV verdict — **fail-closed**.

*Visual: testimony form → tracking code → admin review queue.*

<!-- presenter: 45 seconds. This slide is the moral centre: consent before publication, review before visibility. If mail is configured, show the inbox here; otherwise say “the notice is written to the outbox” and move on. -->

---

## Slide 9 — Dignity by design

- The **Candle of Memory** lets visitors leave a moderated word beside the register — no streaks, no gamification, no pressure mechanics.
- Visual language: ivory, deep brand red `#C8102E`, restrained gold; no gradients, no glassmorphism.
- Typography: Reem Kufi for display, **Readex for small text**; Arabic/French/English with full RTL.
- Demo data is fictional and visibly labelled (`is_demo`, banner, fictional chips).
- No AI portraits, no AI biographies, no synthetic testimony presented as memory.

**The design should feel like a memorial, not a startup landing page.**

<!-- presenter: 25 seconds. Light a candle live only if time permits; otherwise show the moderation queue. -->

---

## Slide 10 — A back office built for accountability

- Three staff roles — **admin, editor, reviewer** — seven permissions, one tested matrix (`src/lib/perms.ts`).
- Every admin page and server action re-checks permission with `requireUser(permission)`.
- Admins and editors sign in with a **second factor** (TOTP + recovery codes); sessions expire and lock after repeated failures.
- Dashboard queues: testimonies and candles awaiting review, recent activity, statistics.
- Import is **dry-run first, all-or-nothing**: real Fidaa CSV/JSON can replace demo data later without partial writes.

*Visual: `/admin` dashboard + RBAC matrix + audit verification.*

<!-- presenter: 35 seconds. Show the dashboard, then jump to audit verification in Slide 11. -->

---

## Slide 11 — Security and privacy are architecture

- **Edge:** Caddy TLS/HSTS, request-size limits, Coraza/CRS WAF; only Caddy publishes 80/443.
- **App:** CSP nonce, origin/CSRF checks, rate limits, Drizzle parameterised queries, React escaping.
- **Identity:** scrypt password hashing, throttled login, hashed IPs, encrypted family contacts.
- **Public data minimisation:** the public API whitelists fields; exports exclude names by default.
- **Audit:** logins, edits, reviews and imports enter a **hash-chained journal** — edited, deleted or reordered entries are detectable.
- **Law 63/2004 posture:** data inventory, consent scopes, withdrawal, retention policy in `docs/data-protection.md`.

<!-- presenter: 30 seconds. Do not recite OWASP. Say: “privacy is enforced by queries and permissions, not by promises.” Mention the audit-chain demo if asked. -->

---

## Slide 12 — Accessible, and designed for elderly hands

- Trilingual AR/FR/EN with correct `lang`/`dir`; skip link, visible focus, keyboard-first navigation.
- Works at 320px, 1024px and 1280px; reduced-motion respected; header/menu checked at small widths.
- Automated harness: axe WCAG A/AA rules across 24 routes (`scripts/accessibility.mjs`).
- Mobile family UI: large text, large targets (≥48px), plain language, **one primary action per view**.
- Family gate design rule: before approval, the contract exposes no names, counts or previews — «حديثٌ لا يخرج عن أهله».

<!-- presenter: 30 seconds. Honest wording if asked: “automated checks pass in our harness; the manual screen-reader pass is recorded in the handoff checklist.” Do not claim a manual pass that has not happened. -->

---

## Slide 13 — Open by default: API, exports, PWA, bonuses

- Public API: `/api/v1/martyrs`, `/monuments`, `/events`, `/regions`, `/stats` — field-whitelisted, published-only.
- Hand-written **OpenAPI 3.1** at `/api/v1/openapi.json` plus a `/developers` page.
- Non-personal exports: CSV, JSON and GeoJSON for memorials/martyrs.
- PWA: installable, service-worker offline fallback, “walk in memory” field route with geolocation ordering.
- Also live: revolutionary timeline, public statistics, the animated candle scene ported from the phone app, and a 3D memorial wall.

**Fidaa does not receive a website. It receives a reusable memory platform.**

<!-- presenter: 30 seconds. Open OpenAPI JSON briefly; do not tour every bonus. -->

---

## Slide 14 — Architecture and hosting: the Docker demo stack

```text
Visitor / family / staff
        │  HTTPS
        ▼
┌─────────────────────────────────────────────┐
│ Caddy — TLS, limits, Coraza WAF             │
└───────────────┬─────────────────────────────┘
                ▼
┌─────────────────────────────────────────────┐
│ Next.js (App Router)                        │
│ pages · server actions · /api/v1            │
│ sharp/ffmpeg upload pipeline · audit        │
└───┬───────────────┬───────────────┬─────────┘
    ▼               ▼               ▼
 PostgreSQL 17   uploads volume   notifications
 + pg_trgm       + ClamAV         outbox → mail worker*
```

- `docker compose up -d --build` starts `db`, `setup`, `app`, `video-worker`, `clamav`, `caddy`.
- Migrations, admin bootstrap and fictional demo seed run automatically on first start.
- CI (`.github/workflows/ci.yml`): Postgres service → migrations → demo seed → tests → app image → Caddy/Coraza image → WAF detection/prevention tests.
- Local checks at `2190163`: typecheck clean, lint 0 errors, production build succeeds, **192 tests pass locally** (91 skipped locally are DB-backed and run in CI against Postgres).
- *Mail today:* Mailpit + `mail:worker` run on the host alongside the stack; folding both into `docker-compose.yml` is handoff step 1.

<!-- presenter: 35 seconds. Be precise: compose is six services; mailpit/mail-worker are the documented next fold-in, not yet in the main compose file. -->

---

## Slide 15 — Mobile companion: honest current state

Today the Expo app is a **read-only companion** to the register:

- browses/searches records, memorials, timeline and statistics through `/api/v1`;
- presents the family space screens as a labelled demo with elderly-first layout;
- stores candles/testimony drafts locally on the device.

Not yet native on the phone: camera/mic capture, push notifications, device map, offline sync for writes.

**Our roadmap is explicit:** wire phone writes to the website backend, add a mobile-safe testimony endpoint, then native capture/push/maps in that order.

<!-- presenter: 20 seconds. Do NOT invite the jury to “open the phone map” — there is none yet. Present the phone as reader + family-UX prototype, then pivot to Slide 16. -->

---

## Slide 16 — Family space: the vision, the safeguards, the truth

**Vision:** a private, Messenger-like space where verified relatives can find each other, request contact, share memories and moderate their own community.

**Non-negotiable safeguards already in the UI contract:**

- first contact is a **conversation request the recipient accepts** — no public audience option in the composer;
- the pre-approval gate reveals **no** names, posts, groups, counts or previews;
- in production, access must be decided **server-side**, never by a cached client flag;
- **no end-to-end encryption claim** — copy states authorised moderators may access content under policy;
- minimal data: relationship type + optional note; no ID documents in the app flow.

**Current state, stated plainly:** the UI and access rules are built and demo-labelled; the production backend is the documented next step — the same Next.js/Postgres website, not a separate service. We will not fake verified access, sent messages or uploads.

<!-- presenter: 35 seconds. Use the sentence: “We started it as a service, decided the website must be the only backend, and we are showing the UI as a demo because we refuse to pretend it is live.” Then advance immediately. -->

---

## Slide 17 — Evidence, not promises

| Claim | Evidence |
|---|---|
| Search quality | `tests/names.test.ts` (38 cases), `tests/search.test.ts`, trigram ranking |
| Permissions | `tests/perms.test.ts` — every role × permission cell |
| Audit integrity | hash-chain verification tests: edit/delete/reorder detection |
| Upload safety | magic-byte allow-list tests, ClamAV fail-closed design in `docs/security.md` |
| API contract | `/api/v1/openapi.json`, API tests, field-whitelist review |
| Delivery | CI: migrations, seed, tests, both Docker images, WAF tests; accessibility harness (24 routes) |

Known limits are documented in `docs/audit-hackathon.md`: manual screen-reader pass, retention purge automation, and in-stack mail delivery remain pre-production hardening items.

<!-- presenter: 25 seconds. If challenged, open the file named in the row. Evidence beats adjectives. -->

---

## Slide 18 — Live demo in five minutes

| Time | Action | Screen |
|---:|---|---|
| 0:00 | Home: flag, mission, totals, demo banner | `/ar` |
| 0:30 | Search a name correctly, then misspelt — Arabic and Latin | `/martyrs`, `/api/suggest` |
| 1:30 | Open the record: facts, bio, gallery, testimony, memorial, permalink/hash | `/m/{id}` |
| 2:15 | Map: filter by region/date, open popup → record | `/map` |
| 3:00 | QR: scan/open `/q/{code}`; show batch ZIP | `/q/{code}`, admin QR |
| 3:45 | Submit a **photo testimony** with consent → tracking code | `/testify` |
| 4:15 | Admin publishes it; show outbox/inbox **only if mail is configured** | `/admin/testimonies` |
| 4:40 | Verify audit chain; close on API/PWA/accessibility | `/admin/audit`, `/developers` |

**Pre-flight:** stack already warm, one browser logged in as admin, second tab on the record, phone on the QR page, `DEMO_MODE=true` explicitly set.

<!-- presenter: rehearse this exact order twice. Cut the candle and family UI before cutting search or testimony. -->

---

## Slide 19 — Roadmap after the hackathon

**Week 1 — make the handoff undeniable**

- Run the Docker stack on a clean machine; fold `mailpit` + `mail-worker` into `docker-compose.yml` (env-var the SMTP host).
- Record one manual NVDA/VoiceOver + TalkBack pass; publish a half-page WCAG conformance statement.
- Add `LICENSE`, finish `CREDITS.md` (three.js), correct stale docs, schedule retention purge.

**Next milestone — family space on the website backend**

- Port `family_*` tables + access state machine into the web Postgres (same migrations, same audit chain).
- Device-token session for mobile; idempotent message/post sends; per-conversation ordering; delete tombstones.
- Replace the demo adapter with an HTTP client behind the existing `FamilyCommunityClient` interface.
- Remove the separate family stack only after the port passes the 18 access tests.

**Then — native mobile:** camera/mic testimony capture, maps, push notifications, offline write queue.

<!-- presenter: 30 seconds. This slide converts unfinished work into an engineering plan with owners and order. -->

---

## Slide 20 — Closing

> **Athar gives Fidaa a register families can trust, researchers can reuse, and staff can audit — without inventing a single memory.**

- Search that forgives Tunisian spelling.
- Testimonies that require consent before publication.
- Memorials reachable by a damaged QR code outdoors.
- An audit trail that detects tampering.
- Open data by default; personal data minimised by design.

**Thank you. We welcome your questions — and your hardest search terms.**

<!-- presenter: 15 seconds. Stop. Invite misspelt names, consent questions and audit-chain challenges. -->

---
---

# Appendix A — Speaker allocation (internal, do not project)

| Segment | Owner | Slides | Job |
|---|---|---|---|
| Story + record | [Name] | 1–4 | Mission, record page, permalink/hash |
| Search + territory | [Name] | 5–7 | Misspelling demo, map, QR scan |
| Trust + operations | [Name] | 8–14 | Consent, RBAC/audit, security, hosting |
| Honest roadmap | [Name] | 15–19 | Phone/family limits stated before the jury finds them |
| Close + Q&A | Rotates | 20 + B | One voice answers; another drives the demo |

Timing budget: **5-minute pitch** (Slides 1–14, brisk) → **5-minute live demo** (Slide 18) → **2-minute video** if the jury format includes it → Q&A.

---

# Appendix B — Q&A defence (internal, do not project)

| Question | Safe, honest answer |
|---|---|
| “Show me the email a family receives.” | “The notice is written to the notifications outbox and delivered by `scripts/mail-worker.ts` when Mailpit/SMTP is configured. In this demo build we show [the inbox / the outbox row] — mail delivery inside the one-command compose stack is step one of our handoff.” Never claim a sent email you cannot show. |
| “Show me the family space working.” | “The screens are complete and demo-labelled; the backend port to the website is the next milestone. The access state machine and its tests exist as the reference implementation. We will not fake verified access or sent messages.” |
| “Is the microservice dropped?” | “The **decision** is documented: no microservice; the website owns the family module. In this snapshot the port is not finished, so we do not enable the disconnected panel. Target architecture is one Next.js/Postgres.” |
| “Show me the map on the phone.” | “The phone map is roadmap. The live map is in the web register you just saw; the phone today is a read-only companion over the same API.” |
| “Can a family record testimony from the phone?” | “Not natively yet — no camera/mic modules are installed. The governed journey is live on the web; mobile capture is sequenced after the backend port.” |
| “Is it WCAG 2.1 AA?” | “Automated axe A/AA, keyboard, skip-link and responsive checks run in `scripts/accessibility.mjs` across 24 routes. The manual screen-reader pass is a recorded handoff item; we claim automated conformance evidence, not a completed manual audit.” |
| “What happens when retention expires?” | “Retention periods are published in `docs/data-protection.md`; the automated purge job is pre-production hardening with Fidaa’s legal owner. Today deletion is staff-driven and audit-logged.” |
| “Prove the audit journal detects tampering.” | Open `/admin/audit`, run verification live, then describe the edit/delete/reorder tests. This is a strength — demonstrate it. |
| “What licence do you hand to Fidaa?” | “The handoff adds a project `LICENSE` file and third-party credits; the phone template licence is replaced before submission. Open-source stack choices are justified in `docs/tech-choices.md`.” |
| “31,000 lines in 38 hours — how?” | “AI-assisted, disclosed in `CREDITS.md`. Each of us can open and explain [file] and defend [decision].” Name one file and one decision per person; do not improvise. |
| “What breaks at 100,000 records?” | “Trigram indexes, cursor-safe queries and map clustering are designed for it; we have no load-test number to invent. First production step is a load profile on Fidaa-sized data.” |
| “Why is demo data randomised?” | “All demo rows carry `is_demo` and a visible banner. Before any public launch Fidaa replaces the set via the documented dry-run import, then clears demo data with `db:clear-demo`.” |

---

# Appendix C — Demo runbook & acceptance checklist (internal)

```powershell
Copy-Item .env.example .env
# .env: three DIFFERENT passwords; CONTACT_ENCRYPTION_KEY + APP_SECRET = openssl rand -hex 32;
# SEED_ADMIN_PASSWORD 12+ chars / 3 classes; DEMO_MODE=true explicitly; ATHAR_WAF_MODE stays DetectionOnly.
docker compose up -d --build
docker compose ps
```

| # | Check | Must happen |
|---:|---|---|
| 1 | `curl -k https://localhost/api/health` | `{"status":"ok","db":true}` |
| 2 | `/ar`, `/fr`, `/en` | demo banner; RTL/LTR correct; flag correct |
| 3 | Misspelt name in Arabic + Latin | ranked results; record opens |
| 4 | Record page | facts/bio/gallery/testimony/memorial/permalink+hash |
| 5 | `/ar/map` | clusters, filters, memorial layer, popup → record |
| 6 | `/admin/monuments/qr-all?format=png` | ZIP + `index.csv` |
| 7 | `/q/{code}` | redirect to memorial with `?src=qr` |
| 8 | Photo testimony with consent | tracking code shown (sharp + ClamAV path) |
| 9 | Admin publishes testimony | status published; notice row written |
| 10 | `/admin/audit` | chain verifies; CSV export works |
| 11 | `GET /api/v1/openapi.json`, `POST /api/candles`, `POST /api/testimonies/status` | 200 / 400 / 400 — never 404 |
| 12 | Home → offline → reload | `/offline` fallback from service worker |

Mail (current code): `MAILPIT_ENABLED=true` plus Mailpit on `127.0.0.1:1025/8025` and `npm run mail:worker` on the host, because `scripts/mail-worker.ts` hardcodes `127.0.0.1:1025` today. Do not set `FAMILY_INTERNAL_URL` for the jury demo unless the family backend port exists in the running build.

Phone against the local stack: `https://localhost` on a physical phone points at the phone itself and Caddy’s internal CA is untrusted by mobile OSes — use Expo web, a LAN/tunnel URL with a trusted certificate, or demo the phone against a deployed build.

---

# Appendix D — Claim discipline (internal, do not project)

**Say**

- “working register” · “governed testimony intake” · “hash-chained audit journal” · “fail-closed uploads”
- “family UI is complete as a labelled demo; the website-backend port is the next milestone”
- “automated accessibility harness” · “retention policy published; purge automation is handoff work”

**Never say**

- “the family space is live / synced” · “messages are end-to-end encrypted” · “the phone records testimony / shows a map / pushes notifications”
- “production-ready mail in one command” (until Mailpit + worker are in `docker-compose.yml` and shown)
- “WCAG AA certified” · “AI-generated portraits/biographies” (prohibited by the brief and by our own rule)

**Three sentences that protect credibility**

1. “Demo data is fictional and labelled; no memory content is AI-generated.”
2. “Consent comes before publication; withdrawal stays possible afterwards.”
3. “Where the product is unfinished, we show you the plan and the tests — not a façade.”
