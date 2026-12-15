# Athar — severe jury assessment

**Date:** 15 December 2026 — **revision 2, against `59fbcf0` (PR #1, family account import)**
**Scope:** both repositories at `main` (web `59fbcf0`, phone `5f7defb`), the local Docker stack as the delivery vehicle, and the 100-point rubric on page 6 of the Fidaa specification.
**Lens:** six teams, three students each, 48 hours, live pitch and demo, one jury, no mercy.

This document is deliberately harsher than `audit-hackathon.md`. That one asks *“is the specification covered?”* and answers 88/100. This one asks *“would this win, and where does it break under questioning?”* and answers **74/100**. Both are honest; they measure different things. The difference is not the code. It is the delivery.

> **Status update — 15 December 2026, against `2190163`.** Since this revision, phases 0–1 of `docs/design-elevation-plan.md` shipped: the web register converged onto the phone app's palette, type scale and surfaces, and the animated candle scene was ported to `/candle`; the home epigraph was also set over the crowd photograph. Measurements: plan §12.1–12.2 (worst-pixel contrast, axe clean on home, 192 tests passing). **The 74/100 below was measured at `59fbcf0` and has not been re-scored** — the convergence work addresses the “two products” criticism in §1 but was not audited here. Treat the score as a floor from that date, not a current value.

---

## 1. The verdict

**74 / 100 as it stands today. 84–86 if the delivery work in §8 is done before the table.**

The register is genuinely good — better than most 48-hour student work I would expect to see, and better than the team seems to realise. The problem is that what the team built and what the team can *show* have drifted apart.

Concretely:

- The requested product (the register) is **14,508 lines** and is solid.
- The unrequested product (a private family social network plus its own backend) is **18,066 lines** and cannot be demonstrated end to end.
- The unrequested mobile app alone, **16,861 lines**, is **larger than the register it accompanies** — and installed with **zero native capabilities**: no camera, no microphone, no image picker, no geolocation, no notifications, no map, no file system.
- The accessibility harness exists but **CI never runs it**; the WCAG 2.1 AA claim has **no manual evidence**; the retention policy that a Tunisian jury may specifically ask about **is not implemented anywhere**.
- **The family backend exists only on paper.** The decision to drop the microservice is documented; the port is not done, and the admin panel merged on the last morning calls endpoints that no code implements.
- **No one has produced evidence of starting the stack.** In the audit window, the product had never been run end to end by the team that built it.

That last point is the one that costs places. A jury cannot award points for a product it watches you fail to start.

---

## 2. Severe score against the real rubric

The specification's §9 table awards 25 / 15 / 20 / 15 / 15 / 10. Scoring it as a jury would, not as a feature checklist:

| §9 criterion | Max | Severe | Why it lost points |
| --- | ---: | ---: | --- |
| Functional conformance | 25 | **21** | Notifications never leave the outbox; QR PDF cannot carry the Arabic name; the phone cannot capture or map; the family space cannot be demonstrated |
| Security, data protection, permissions | 15 | **12** | Excellent work, then a second backend with its own key and database whose endpoints do not exist; reviewers have no second factor; audit chain anchored in the same DB; demo mode is the default |
| Hosting readiness, technical quality, documentation | 20 | **13** | One-command stack never run for evidence; inert mail path; zero end-to-end tests; 16.8k phone lines with no test, lint or typecheck script; a user guide that documents a family import the code cannot perform; no licence file |
| UX, design, dignity, accessibility | 15 | **12** | WCAG AA claimed without a manual AT pass or conformance statement; the mobile experience is a reader, not a tool. The off-brand web family page is gone |
| Originality, additions, renewal | 15 | **10** | Two of the three original ideas are outside the product or unfinished; the phone duplicates the web |
| Presentation and teamwork | 10 | **6** | No pitch, no video, no demo script, no screenshots; phone history is 33/33 by one author |
| **Total** | **100** | **74** | |

**What moved in revision 2 (PR #1).** The off-brand web family page was replaced by a clean 23-line stub that points to the app: **UX +1**. Editors now need a second factor: security held at 12 because reviewers still do not, and the new admin import proxies to a service that does not implement its endpoints. That last fact, plus `docs/user-guide.md` §9 instructing staff to perform an import that cannot succeed and `docs/security.md` still asserting a separate family service, costs a documentation point: **hosting/quality −1**. The headline is unchanged, but the composition is: the visible brand defect is fixed and the invisible one is now documented as if it worked.

**Why 74 and not 88.** The 88 in `audit-hackathon.md` is a *conformance* score: it credits every §3 requirement that exists in code and works in principle. A jury does not score in principle. It scores what it sees in ten minutes, under questioning, next to five other teams. On that basis the same codebase loses 14 points — almost all of them in the 35 points that reward delivery (hosting/quality, UX, presentation).

**Where the range comes from.** 72–76 if the demo goes as the repository currently suggests. 84–86 if the team runs the stack, rehearses, fixes the mail path, records one accessibility pass and shows the family space honestly. Above 86 requires the family port, which is not a pre-demo task.

---

## 3. The six uncomfortable truths

### 3.1 The portfolio is upside down

| Artifact | Lines (TS/TSX) | In the spec? | Demonstrates end to end? |
| --- | ---: | --- | --- |
| Register (web) | 14,508 | **Yes** | Yes, once the stack runs |
| Expo app | 16,861 | No (a bonus at best) | Read-only |
| Family service | 1,205 | No | No — three access routes, separate DB, not deployed |

The two things that cost 18,066 lines are the two things a severe jury will ask about first, because they are the most visible. The answer to both questions is currently “not really”. That is a strategic error, and it is the single largest reason the jury score is below the conformance score.

### 3.2 The phone has no native capability

`AtharPhoneApp/package.json` contains no `expo-camera`, no `expo-av`, no `expo-image-picker`, no `expo-location`, no `expo-notifications`, no `expo-file-system`, no `react-native-maps`, no WebView. `screens/MapScreen.tsx` imports only `View`, `Text` and `Pressable` — there is no map on the phone.

So the three reasons a family would install an app are all absent:

- **A map on the phone** — does not exist.
- **Record a testimony from the phone** — `TestifyScreen` is a local draft; there is no camera or microphone to record with.
- **Be notified** — no push, no notifications.

What remains is a React Native client that performs HTTP GET and AsyncStorage writes. It is a second skin over the same read-only API, 16,861 lines long, with no tests, no `lint`, no `typecheck` script and no CI. A severe juror will ask why it exists. “Because it looks good” is the honest answer, and it is not a point-winning one.

### 3.3 The family space is a product the jury did not ask for, and cannot see

Messenger-style shell, conversation requests, groups, stories, reports, blocks, guidelines, demo controls — all polished, all fake. `features/family-community/client.ts` always returns `DemoFamilyCommunityClient`. The website side is now staff-only (`FAMILY_STAFF_KEY`) and returns `503` unless `FAMILY_INTERNAL_URL` is set.

If a juror says “show me the family space”, the truthful answer is: *“it runs on demo data; the backend is a separate service we decided to fold into the website and have not finished.”* That answer is respectable if delivered confidently and disastrously if it arrives as a surprise.

### 3.4 “Production ready” is a claim the repository does not yet support

- The stack has never been run to completion with evidence in this audit window.
- `MAILPIT_ENABLED=false` by default, so `mailQueue()` returns `stored`; §3.5 “notifications to the concerned parties” is inert in the one-command stack.
- `DEMO_MODE !== "false"` means **demo mode is on when the variable is absent**. A deployment that forgets it ships the fictional banner and the demo seed path.
- Retention is described in `docs/data-protection.md`; a grep across `src/` and `scripts/` finds **no purge job, no cron, no scheduled deletion**. Law 63/2004 retention is documented, not enforced.
- The main repository has **no LICENSE file**. Rights are asserted in a README paragraph; the phone repository carries Expo's MIT template with “Copyright (c) 2015-present 650 Industries”.
- WCAG 2.1 AA is claimed in `docs/accessibility.md` (244 words). Its manual section is a to-do list, not a record. `@playwright/test` is installed, there is **no Playwright config and no spec file**, and `test:a11y` is **not in CI**.

Any one of these is survivable. Together they turn “ready to host immediately” — the specification's own phrase — into a claim the jury can dismantle in three questions.

### 3.5 The code has never been clicked by a machine, end to end

177 tests pass locally, 89 are DB-backed and run in CI, and the CI job builds both images and exercises the WAF. That is far above the norm. But there is **no end-to-end test**: no Playwright spec, no Cypress, nothing that opens a browser, submits the testimony form, and asserts the tracking code appears. The accessibility harness that does drive Chrome is a standalone script outside CI.

For a register whose whole value is a chain — submit → review → publish → notify → track → withdraw — the absence of one automated traversal of that chain is the quality gap a technical juror will find first.

### 3.6 Authorship will be questioned, and the team must have an answer ready

The timeline is defensible: web commits span **13 Dec 14:37 → 15 Dec 05:01**, about **38.5 hours**; the phone spans 13 Dec 15:22 → 15 Dec 04:09. That is inside the 48-hour window, and the first commit is a 141-line README, not a dumped codebase. Good.

The volume is not defensible on its face: roughly **31,000 lines** of TypeScript in 38 hours. `CREDITS.md` discloses AI assistance, which is the right thing to do. But a severe jury will still ask *“which parts did you write, and which parts can you explain?”* — and the phone repository's history (33 commits, one author, no tests) makes that question sharper for the member who owns 16,861 of those lines.

Prepare a concrete answer: one file each that you can open cold and explain line by line, and one design decision you personally made and defended.

### 3.7 The family backend was never written — and PR #1 makes it harder to ignore

This is the finding that changed with the new `main`, and it is worse than “a second service we did not deploy”.

- The frozen `family-service` implements **three routes**: `GET /access`, `POST /access/request`, `POST /access/information` (plus `/healthz`). Its 343-line schema defines sixteen tables, but there is no code for posts, groups, conversations, messages, reports or media.
- The website admin panel calls **eight endpoints that exist nowhere in either repository**: `/internal/reviews`, `/internal/memories`, `/internal/recovery`, `/internal/founders`, `/internal/founders/import`, `/internal/founders/activation`, `/internal/founders/memorial`, `/internal/founders/cancel`.
- PR #1 adds a genuinely well-made import: XLSX/CSV with Arabic and French headers, UTF-8 → Windows-1256 fallback, 500-row cap, a generated template its own reader accepts, a mandatory dry run, per-row issues, martyr-name disambiguation, audit entries, admin-only code hand-over, and ten tests. **All of it terminates in `/internal/founders/import`, which returns 503 or 404.**
- The overlay gained `FAMILY_SMTP_URL` and `FAMILY_SMS_URL` for activation codes — real messages to real relatives — wired to a service that cannot issue them.
- Meanwhile `docs/user-guide.md` §9 tells staff to download the template, upload it, press “verify”, then continue: a procedure that fails at step 2. `docs/security.md` still states that family accounts live “dans un service et une base séparés”, contradicting the decision.

**Why it matters for the jury:** if `FAMILY_INTERNAL_URL` is left unset (the default), the nav entries are hidden and nothing breaks — the safest configuration is also the one where none of this work is visible. If it is set, the panel renders an error page in front of a juror. There is no third option tonight.

**What to do with it:** do not enable the panel. Either delete it with the overlay (30 minutes, and say the port is planned), or keep it but label the whole family area “demo UI, backend not connected” on one slide. What you must not do is let a juror follow your own user guide into a dead endpoint.

---

## 4. Competitive reality

I cannot see the other five teams, so this is a base-rate argument, not a prediction.

In a Tunisian student hackathon of this format, the distribution of entries is usually:

- 2–3 teams with a CRUD app and a template design, partially working.
- 1–2 teams with an impressive-looking mock-up that does not persist.
- occasionally, one team with a real system.

On **technical merit, this project is plausibly first**: name-skeleton search with 38 test cases, a hash-chained audit journal, a real upload pipeline, RBAC, an open API with OpenAPI 3.1, QR plaques, a PWA, a 3D wall. Very few student teams produce that in 48 hours.

On **total score it is not safe**, for three reasons:

1. **35 of the 100 points are delivery** (UX/design 15, presentation/teamwork 10, plus the documentation half of the 20). The project's strengths — audit chain, search normalisation, upload hardening — are invisible unless narrated. A jury that watches five polished demos and then a hesitant one will not go reading your source to find out you were better.
2. **The most visible artifacts are the weakest ones.** The phone is the thing people pick up. The family space is the thing that looks like a product. Both are the parts that cannot be demonstrated.
3. **The demo failure mode is already visible in the repo.** No pitch, no video, no screenshots, no script, no e2e run. If the team does not fix that, the jury will be judging an unstarted stack.

Realistic placement: **top 2 on technical merit; 1st–3rd overall, decided by the ten minutes at the table rather than by the code.**

---

## 5. The Q&A attack list

What a severe juror asks, what they expect, and what the honest answer is today.

| # | Question | Honest answer today | Damage |
| --- | --- | --- | --- |
| 1 | “Submit a testimony and show me the email the family receives.” | Cannot: no mail worker in the stack, `MAILPIT_ENABLED=false` | **High** — it is a §3.5 requirement |
| 2 | “Show me the family space working.” | Demo data only; the backend implements three access routes and none of the eight endpoints the admin panel calls | **High** — it is the most visible feature |
| 3 | “Show me the map on the phone.” | There is no map on the phone | **High** — a phone without a map in a geolocated register |
| 4 | “Can a family record a testimony from the phone?” | No: no camera, no microphone, draft only | **High** |
| 5 | “Which of you built the mobile app?” | One member, 33/33 commits, no tests | **Medium** — teamwork is 10 points |
| 6 | “31,000 lines in 38 hours — how?” | AI-assisted, disclosed in CREDITS; then name what you wrote | **Medium** — depends entirely on the answer's confidence |
| 7 | “Is it WCAG 2.1 AA?” | Automated axe only; no NVDA/VoiceOver pass recorded | **Medium** — accessibility is 15 points |
| 8 | “What happens when the retention period expires?” | Nothing automated; the policy is documented | **Medium** — Law 63/2004 is named in the spec |
| 9 | “Your guide says import families here — show me.” | The guide is ahead of the backend; the endpoints do not exist | **High** if attempted, **none** if the panel is hidden and the decision is stated |
| 10 | “Prove the audit journal detects tampering.” | Can be shown live; it is genuinely strong | **Gain** — demonstrate it |
| 11 | “What licence do you hand to Fidaa?” | README paragraph; no LICENSE file; phone carries Expo's MIT | **Low–Medium** |
| 12 | “What breaks at 100,000 records?” | Trigram search + clusters are designed for it; no load test evidence | **Low** — answer with the design, not a number |

Questions 1–4 are all the same question: *does the mobile and notification layer actually deliver?* Today the answer is no, and it is asked four different ways. Fixing #1 costs thirty minutes; #3 and #4 cannot be fixed safely before the demo and should be conceded with a roadmap sentence.

---

## 6. What will lose you a place

Ranked by how much damage each does per minute of jury attention:

1. **The stack fails to start, or starts and something central is broken.** Everything else is moot.
2. **The family panel is enabled for a juror.** Its eight endpoints do not exist; the page is an error message, and the user guide invited the juror to ask for it.
3. **The family space is shown and turns out to be demo data.** The team looks like it built the wrong product and did not notice.
4. **The phone is passed around and nothing on it can do anything.** A 16.8k-line artifact becomes a liability instead of an asset.
4. **“Ready to host” collapses on the mail question** — a requirement, a five-second demo, and an empty inbox.
5. **A juror asks about accessibility or retention and gets a document instead of evidence.**
6. **The pitch spends its five minutes on the family social network** instead of the register.
7. **The team cannot say who wrote what.** 31k lines in 38 hours invites the question.

---

## 7. What is genuinely excellent (do not bury it)

A severe audit that only attacks is a bad audit. These are first-rate and should be the spine of the pitch:

- **Name search.** A consonant skeleton shared by Arabic and Latin spellings, `ة/ه`, `ى/ي`, `ڨ/ڤ`, Ben/Bin, El/Al, plus trigram similarity and a 0.42 threshold, with 38 test cases. This is the most defensible piece of engineering in the project and it is the thing a Fidaa archivist will actually feel.
- **The audit journal.** Hash-chained, verified from the dashboard, with tests that detect edited, deleted and reordered entries. Very few professional teams ship this.
- **The upload pipeline.** Magic-byte allow-list, re-encode through sharp, metadata and GPS stripped, mandatory ClamAV verdict, fail-closed. Correct by design, not by accident.
- **The open API.** Field-by-field whitelisting, published-only queries, names excluded from exports by default, hand-written OpenAPI 3.1, live at `/api/v1/openapi.json`.
- **The QR plaque chain.** Short `/q/{code}` URL, level-H error correction for outdoor damage, batch ZIP with `index.csv`, and an HTML print sheet that shapes Arabic correctly when the PDF cannot.
- **The design language.** Ivory, deep red `#C8102E`, gold, Reem Kufi for display and Readex for text, no gradients, no gamification. It looks like a memorial, not a startup.
- **The CI.** Postgres service, migrations, demo seed, 177 tests, both images built, WAF detection and prevention tests.

---

## 8. What actually moves the needle now

Ordered by points per hour. This is the whole remaining plan.

| # | Action | Time | Points | Why |
| --- | --- | ---: | ---: | --- |
| 1 | Run `docker compose up -d --build` and fix every failure | 2 h | **+4–6** | Protects hosting, functional and UX at once; also produces the screenshots and video |
| 2 | Rehearse the 7-minute script (§7.5 of the technical audit) twice | 2 h | **+3–5** | Presentation is 10 points and is currently empty |
| 3 | Add `mailpit` + `mail-worker` to the stack (env-var the hardcoded host) | 30 min | **+2** | Turns Q&A #1 from a failure into a demo |
| 4 | Run `npm run test:a11y`, save the report, write a half-page conformance statement | 1 h | **+2** | Converts an unsupported claim into evidence |
| 5 | Hide the family admin panel and the `/family` nav entries; do not set `FAMILY_INTERNAL_URL` | 10 min | **+1** | Prevents a juror from following your own user guide into an error page |
| 6 | Add a LICENSE, update `CREDITS.md` (three.js), correct `user-guide.md` §9 and `security.md` | 45 min | **+1** | Cheap credibility; removes a documented contradiction |
| 7 | Record the 2-minute video from the running stack | 1.5 h | **+2** | The only artifact that survives after the event |
| 8 | Prepare the authorship answer: two files each, one decision each | 30 min | **+1** | Neutralises Q&A #5 and #6 |

**What not to do before the demo:** do not start the family port (3–5 focused days now, not 1–2 — the reference service implements three routes, not twenty-three), do not add camera capture to the phone (untested native code is how demos die), do not migrate the Vercel deployment, do not rewrite history to spread commits.

**What to do with the family space instead:** delete `docker-compose.family.yml`, `docker/family.caddy` and the `/admin/family*` panel from the tree, state the decision in one slide — *“we started the family community as a service, then decided the website must be the only backend; the port is planned, the UI is complete, and we are showing it as a demo because we refuse to pretend it is live”* — and move on. That sentence converts a weakness into evidence of judgement. It is worth more than the feature.

---

## 9. The paragraph a severe juror would write

> A register with serious engineering underneath it: a search that actually understands Tunisian names, an audit journal that detects tampering, an upload path that would survive contact with the internet, and a design that respects the subject. The team then spent its remaining hours on a private social network and a mobile app the brief never asked for — an app that cannot take a photo, cannot show a map and cannot notify anyone — and shipped an admin console whose backend was never written. The register is top of this field. The submission is not, yet, because it asks the jury to take on trust the three things it should have shown: that it runs, that it notifies, and that it is accessible. Fix the demonstration and this wins. Leave it as it is and a weaker project with a better ten minutes will beat it.
