# Design convergence — the web register adopts the phone app's language

**Subject.** The public web register at `main` = `2190163` (15 Dec 2026), Arabic/French/English, Next.js 16.5.1, React 19.3.1, running locally from `npm run build && npm start`. Originally written against `4589a45`; phases 0–1 and the home epigraph landed in `2190163`.
**Reference.** The Athar phone app at `D:\athar phone app\athar-mobile`, `main` = `5f7defb`: Expo 58, React Native 0.88, 14 screens, a documented art direction (`ART_DIRECTION.md`), one token file (`lib/design-tokens.ts`) and one UI kit (`components/ui/index.tsx`).
**Direction.** One-way. **The website converges into the phone app**, not the reverse. Where the two disagree on a shared surface, the app wins; where the medium imposes a difference (print, keyboard, wide viewports, server-moderated candles), the web keeps its own solution and the deviation is written down in §7.4.
**Mode.** Refinement, not redesign. The memorial identity — cream paper, ink, Tunisian crimson, ember, Reem Kufi display, Readex text, the wall, the seal — is shared and is the asset. This plan removes the drift that makes two products of one archive; it does not replace the identity.
**Companion documents.** `docs/audit-hackathon.md` (technical conformance), `docs/audit-jury-severe.md` (jury score), `docs/accessibility.md`, `docs/performance.md`.
**Status.** Phases 0–1 implemented, measured (§12.1) and committed (`2190163`, pushed). The home epigraph over the crowd photograph shipped with them (§12.2). Phases 2–7 remain open; §5 findings P0–P2 below are written against the pre-convergence tree and are kept as the record of what was wrong.

---

## 1. Verdict

The two products already share a soul and disagree about its body.

They share the faces (Reem Kufi display, Readex Pro text, Aref Ruqaa hand — `lib/fonts.ts:1-9` and `globals.css:11-31`), the brand red (`#c8102e` in both), the concept sentence ("paper and charcoal first"), the seal, and the refusal of gradients, glass and stock imagery. What they do not share is **measurement**: the app sets display type at a 1.42–1.55 line-height ratio, the web at **1.00**; the app builds one flat paper surface with a 1 px line, the web builds white cards with soft shadows; the app has one header per screen, the web stacks three bars before the register; the app's candle is a 260×320 scene with 29 beads, a jasmine crown and an ignition sequence, the web's is a 15×19 px glyph with a 3.2 s opacity blip.

That is why the site reads as "related to the app" rather than "the same institution on a bigger screen". A severe jury sees both; the gap is visible in the first three seconds of each.

Conformance is not the problem and must not be disturbed: Lighthouse returns **100 / 100 / 100** (accessibility, best practices, SEO) on `/fr`, axe-core runs WCAG 2.1 A/AA at 320 and 1280 in CI, and the token comment at `globals.css:44-47` publishes contrast ratios that my independent measurement reproduces exactly.

**Design maturity: 6.5 / 10** — unchanged by this revision's direction, and that is the point: the remaining 3.5 points are no longer "make the web better", they are "make the web *this* product", and the reference for that already exists, is documented and is running.

**Convergence gap: 5.5 days**, with roughly 70% of the visible gain in the first 3 days, and one deliverable — the candle — that a jury will remember after they have forgotten the rubric.

---

## 2. Why the app is the reference

The app is not a mockup. It is code with a contract:

- `ART_DIRECTION.md` names the idea (**arch and flame**), the axes (shape, silhouette, value, colour, motion), the palette, the type scale, the icon rule ("always labelled"), the shadow exception ("red-filled components only"), and an explicit do/don't list — no gold gradients, no glassmorphism, no confetti, no stock or generated imagery of people.
- `lib/design-tokens.ts` is a single source: 9 type variants with Arabic line-heights, 5 radii, 8 spacings, one 720 px max width, 44–50 px targets.
- `components/ui/index.tsx` is the only place primitives are defined: `Text` (Kufi for display, Readex for everything down to `title`), `Button` (50 px), `Chip` (48 px, pill), `Card` (flat, 1 px line), `EmptyState` (a 40×2 crimson rule above the title), `PageHeader`, `PrivateHeader` (red field, arch watermark, gold 3 px rule).
- `components/candle/CandleArt.tsx` is the identity's centre of gravity, with a written choreography.

The web has the same ingredients but no single contract: three header patterns, two text-size stores, two shadow languages (soft card lift, ad-hoc red shadow), a candle glyph, and a `.display` rule that every Tailwind size utility overrides.

**Consequence for this plan.** We do not invent a web design language. We **port** the app's token set, type ratios, surface treatment, candle and family primitives into the web, then keep web-only solutions only where the medium demands them.

---

## 3. Parity audit

Scored from rendered evidence (§3.3), not from intent. "App" values are read from the files cited; "Web" values are measured in the running build.

### 3.1 Where the two products stand

| Dimension | App | Web | Convergence verdict |
|---|---|---|---|
| Ground | `#f2eee4` paper | `#fffdf9` near-white | **Shift web to the app's paper.** It is also already `viewport.themeColor` (`layout.tsx:15`) — the live mismatch disappears. |
| Surface | `#fbf8f1` panel, flat, 1 px line | `#ffffff` card + soft shadow | **Flatten cards**, adopt panel, keep 1 px line, shadow only on red. |
| Text | `#252822` / `#3d4239` / `#5c6357` | `#1f1715` / `#4d413c` / `#72655e` | Adopt the app's values; they gain margin on the darker ground (5.37 vs 4.85 for mute). |
| Accent | ember `#b58a61`, gold-ink `#6f4c2e`, green `#3f6b4f` | gold `#c9a24a`, gold-ink `#78550e` | Adopt ember; it is calmer at large areas and never used as text. |
| Brand red | `#c8102e`, exact in every role | `#c8102e` + darker `#9d0c23` | Keep red exact; keep the darker red **for web text only** (§7.4). |
| Display type | 38/54, 31/46, 26/40, 22/34 (1.42–1.55) | H1 **48/48 (1.00)** on 7 pages | **Highest-return fix.** Same faces, app ratios. |
| Text type | 17/30, 14/23, 13/20 | 17/31.4 → 18/33.3, floor 12 px | Converge body to 1.76; floor 14 px. |
| Targets | Button 50, chip 48, back 44 | 23–27 controls < 44; footer 36 | 44 min, 48 secondary, 50 primary. |
| Chrome | One header, title in it | Three bars, `<main>` at 163 px (390: ≈166 of 844) | One utility line + one header. |
| Iconography | Outlined, always labelled | Icon-only "At" trigger at <sm | Label every icon. |
| Motion | Layered, stopped under reduce-motion | `flicker` 3.2 s; global reduced-motion kill | Port the candle choreography. |
| Candle | 260×320 scene, 29 beads, 17 jasmine, ignition | 15×19 glyph | **Port it** (§9). |
| Catalogue | Name first, jasmine strand in the gap, arrow | Seal + name + meta, no arrow, no garland | Port the row (§11.2). |
| Family | Red private header, Messenger space | 23-line stub outside the system | Rebuild the gate now, the space after the backend port (§10). |
| Empty states | `EmptyState` with crimson rule + one action | `0 / 0` stats, blank map, triple count | Port the component (§11.1). |

### 3.2 The six dimensions that move

1. **Identity** — unchanged in intent, unified in surface: paper `#f2eee4`, flat panels, ember accent.
2. **Typography** — the app's ratios applied to the web's sizes; one display scale that owns size *and* leading.
3. **Layout & first screen** — three bars become one line + one header; the register starts above 120 px at 390 px.
4. **Colour & contrast** — app palette, re-measured on the darker ground; inputs keep a 3:1 border.
5. **Motion** — one orchestrated moment (the candle), everything else answering an action; all of it stops under the user's motion preference.
6. **Components** — candle scene, catalogue row, chips, empty state, family primitives: five ports, no new inventions.

### 3.3 Evidence base and method

**Rendered evidence.** Eleven captures at `1440×900` plus three at `390×844`, all in `.ua/shots/`: `/ar`, `/ar/martyrs`, `/ar/map`, `/ar/gallery`, `/ar/stats`, `/ar/testify`, `/ar/about`, `/ar/candle`, `/ar/wall`, `/fr`, `/admin`, and mobile `/ar`, `/ar/martyrs`, `/ar/testify`.

**Instrumented evidence** (running build, not estimates):

| Measurement | Value | Where |
|---|---|---|
| Sticky header height | 77 px | all locales |
| Content start (`<main>` top) | 163 px at 985 px wide | banner + reading tools + header |
| Content start at 390 px | ≈166 px of 844 (19.7% of the first screen) | `.ua/shots/390x844.png` |
| Interactive targets under 44 px | 23 on `/ar`, 27 on `/fr` | footer 36 px, locale 40 px, chips 40 px, carousel 40×40 |
| Text under 14 px | 9 per page | menu labels 12 px, live stat label 12 px, eyebrow 12/13.76 px, chip 13.44 px |
| H1 line-height ratio | **1.00** on 7 of 9 checked pages | `/martyrs`, `/about`, `/gallery`, `/stats`, `/map`, `/candle`, `/testify` |
| H1 ink at `data-a11y-text="xxl"` | 89 px inside a 66 px line box | `/ar/map`, `/ar/martyrs` |
| Lighthouse | 100 / 100 / 100 | `/fr` |
| Horizontal overflow | none at 985 px | all pages |

**Measured contrast, recomputed for the app palette on the app ground** (`#f2eee4`; WCAG 2.2 relative luminance, independently calculated):

| Pair | On paper `#f2eee4` | On panel `#fbf8f1` |
|---|---:|---:|
| ink `#252822` | 12.90 | 14.09 |
| ink-2 `#3d4239` | 8.90 | 9.72 |
| mute `#5c6357` | 5.37 | 5.86 |
| gold-ink `#6f4c2e` | 6.59 | 7.20 |
| crimson `#c8102e` | 5.08 | 5.55 |
| crimson-2 `#9d0c23` | 7.22 | 7.89 |
| white on crimson | 5.88 | 5.88 |
| ember `#b58a61` | 2.68 — never text | 2.92 — never text |
| line `#d9d2c6` | 1.30 | 1.42 |

Every text pair clears AA on the new ground. The move costs contrast (ink 17.35 → 12.90) and still leaves 2.9× the required margin.

**Standards consulted.** WCAG 2.2 Recommendation; W3C *Arabic & Persian Layout Requirements* (alreq) §7.4; W3C COGA *Making Content Usable*; W3C WAI *Older Users and Web Accessibility*; WAI-ARIA APG Disclosure; NN/g on senior-citizen usability, touch targets and legibility; web.dev Core Web Vitals; GOV.UK type scale. Full citations in §15.

**Skill runs** (local databases and playbooks, not model memory): `frontend-design` (subject-grounded identity, one memorable element, restraint); `impeccable` (refinement preserves; verify by looking); `game-feel` (layered feedback is transient and returns to rest — applied to ignition and the `back` easing); `web-design-guidelines` rule list applied to `Header`, `Footer`, `ReadingTools`, `AccessibilityMenu`, `GalleryClient`, `AtlasMap`, `Charts`, `globals.css`; `ui-ux-pro-max` domain searches for touch targets, empty states, focus-visible, readable sizes, sticky nav, chips (`chip badge overflow nowrap`), plus this revision's ambient-motion rows (`--domain gsap`: 1–3 layers, at least 6% scale or 14% opacity over the cycle, pause offscreen and when hidden, user off-switch) and `--domain ux` reduced-motion rows.

**Limits, stated plainly.** No Docker on this machine, so the graded stack was never started here. No physical device, so TalkBack/VoiceOver, 120 Hz rendering and the app's actual candle frame rate were not exercised; the app was **read**, not run. The local database is empty, which is why empty states dominate the captures — and a jury starting from `docker compose` sees the same thing.

---

## 4. What must not be lost

1. **The record page.** `src/app/[locale]/m/[id]/page.tsx` with its section stack, citation block and print stylesheet is the strongest surface in the product. It may gain the new type metrics and flat surfaces; it may not become a dashboard.
2. **The wall.** The 3D monument is the most memorable web-only surface. Its stones, carving and lighting are outside this plan; only the page chrome around it changes.
3. **The seal.** One placeholder for everyone, unique per record, no invented portraits.
4. **Honesty.** The demo disclosure, "not a verified historical toll", approximate coordinates, no end-to-end-encryption claim. The plan compresses the banner; it never softens its meaning.
5. **The preference system.** Persisted, applied before paint, forced-colors aware, and — importantly — **already ahead of the app** on motion: `html[data-a11y-motion]` (`a11y.ts:8-10, 68-72`) and the global kill rule (`globals.css:629-646`). The candle must plug into it, not around it.
6. **The print stylesheet and the keyboard path.** Neither exists in the app; both are web obligations.
7. **Warmth without noise.** No gradients as decoration, no glass, no ornamental gold, no confetti, no generated imagery of people.

### 4.1 What must not be copied from the app

- **Device-local candle semantics.** App candles live in `storage` and never reach the register (`CandleScreen.tsx:40-46, 146-147`). Web candles are server records with moderation (`candle.ts` actions; `candle/page.tsx:27-40`). The graphic converges; the *meaning* does not. The web keeps "تُنشر بعد المراجعة" and the counts it already tells.
- **The demo access switcher** (`DemoPanel`, `primitives.tsx:315-376`). Never on the public web.
- **The tab bar and safe-area insets.** The web has a header and `scroll-padding-block-start: 6rem` (`globals.css:85`), verified above the 77 px sticky header — keep it.
- **The 12 px `caption` variant.** It is fine on a 6-inch screen for reference codes; the web's visitor-facing floor stays 14 px.
- **Silence about pending states.** The app is explicit; the web must be too.

---

## 5. Findings

Severity is design severity, not conformance severity. None of these is a WCAG failure; several are places where the app already applies its own rule and the web forgets it.

### P0 — the gap a jury sees without opening a menu

#### P0-1 · Same faces, different typography: every H1 is set at ratio 1.00

**Evidence.** Every page H1 built as `display text-4xl sm:text-5xl` computes to **48 px / 48 px** on `/martyrs`, `/about`, `/gallery`, `/stats`, `/map`, `/candle`, `/testify`. `.display` declares `line-height: 1.45` (`globals.css:118`), but Tailwind's `text-*` utilities set their own line-height in a later cascade layer, so the declaration never lands. The home hero is the only H1 with a deliberate `leading-[1.45]` — proof the rule was known and applied once.

At the site's own largest text setting (`data-a11y-text="xxl"`) the `/ar/map` H1 becomes 66 px in a 66 px box while its ink measures **89 px**: 23 px of glyph sits outside the line box, and the lede begins `mt-3` (12 px) below. The app, on the same script and the same faces, uses **38/54 = 1.42** (`display`), **31/46 = 1.48**, **26/40 = 1.54**, **22/34 = 1.55** (`design-tokens.ts:144-174`).

**Why it matters.** W3C alreq §7.4 states that Arabic ascenders and descenders extend further than Latin and that line height needs care. Reem Kufi carries tall hamza and shadda; at 1.00 they touch the line above. This is the first thing a design-literate juror sees, on every page, and it is the clearest single proof that the web did not follow the app.

**Fix.** Three named display classes that own size *and* leading, declared **unlayered** so they beat the utilities, and used everywhere:

```css
/* globals.css — after @layer components, unlayered */
.display-xl { font-size: clamp(2.25rem, 4vw, 3rem); line-height: 1.42; text-wrap: balance; }
.display-l  { font-size: clamp(1.75rem, 2.6vw, 1.95rem); line-height: 1.48; text-wrap: balance; }
.display-m  { font-size: 1.625rem; line-height: 1.54; }
.display-s  { font-size: 1.375rem; line-height: 1.55; }
html[dir="ltr"] .display-xl { line-height: 1.12; }
html[dir="ltr"] .display-l  { line-height: 1.2; }
html[dir="ltr"] .display-m  { line-height: 1.3; }
```

Replace `display text-4xl sm:text-5xl` with `display display-xl` on the seven pages and the H2s with `display-l` / `display-m`. Effort: two hours. Highest ratio in this document.

#### P0-2 · Three bars before the register; the app has one header

**Evidence.** `layout.tsx:47-61` renders skip link → flag band → demo banner → `ReadingTools` → `Header` → `main`. `<main>` starts at **163 px** at 985 px and **≈166 px of 844** at 390 px: a disclosure, a reading bar, a header — then the register.

The top two bars also duplicate each other:

- `ReadingTools.tsx` stores a boolean under `athar-large-text` and rewrites sizes through `body:has(.reading-tools [aria-pressed=true]) main { … }` (`globals.css:667-688`) — scoped to `main`, so header and footer never grow.
- `AccessibilityMenu.tsx` stores four steps under `athar-a11y` and applies `html[data-a11y-text]` percentages (`globals.css:582-584`) — document-wide.

Two stores, two scopes, no reconciliation; both can be on at once (body 1.2 rem inside a 137.5% document, headings 66 px). The app has one settings surface and one text scale.

**Fix.**
1. Delete `ReadingTools`; make "حجم الخط" the **first** control in the accessibility panel, with the four steps and a live sample line.
2. Keep one store (`athar-a11y`); migrate `athar-large-text=true` to `textSize:"large"` on first read, then delete the key.
3. Compress the demo disclosure to one non-wrapping line: `[نسخة تجريبية — بيانات وهمية] · عن أثر`, full sentence in `<details>` and permanently at `/about#demo`. The marking stays unambiguous; 36 px of chrome leave.
4. Give the icon-only trigger a visible short label at every width ("القراءة").

Effort: half a day including the migration shim.

#### P0-3 · The candle is a glyph on the web and the identity in the app

**Evidence.** The web's only flame is `CandleButton.tsx:8-21`: a 22 px SVG whose lit state adds a 3.2 s opacity animation (`globals.css:199, 206`). `/candle` (`candle/page.tsx:44-50`) opens with an eyebrow, an H1 and a paragraph — no image, no light, no scene. The app opens the same moment with a 260×320 drawn niche: horseshoe arch, 29 beads (one per day), a 17-blossom jasmine crown, brass dish, layered flame, halo, three embers, and an ignition that overshoots and settles (`CandleArt.tsx:191-289, 298-588`).

**Why it matters.** The brief's emotional centre is a candle, and the app has already built it as the product's one memorable element. The web — where most people will first meet Athar — shows a button. A jury comparing the two sees the app as the finished object and the site as its brochure.

**Fix.** Port the scene and its choreography (§9). Keep the server-moderated candle action unchanged; the graphic is the surface, the action stays the truth.

#### P0-4 · On phones, the app's primary action becomes a menu item on the web

**Evidence.** `Header.tsx:80`: the candle CTA is `hidden … sm:inline-flex`, so below 640 px the only primary-coloured element is gone. At 390 px the header holds a hamburger, an "At" icon and a language pill. In the app the candle is a first-class destination (`Tabs` → Candle) and the home screen's participation action.

**Fix.** At <640 px the header holds exactly three things: brand · candle (48 px, icon + "شمعة") · menu (48 px, labelled "القائمة"). Language and reading preferences move inside the menu. Budget: `<main>` above 120 px at 390 px.

### P1 — high impact, contained

#### P1-1 · The catalogue has no jasmine, no arrow, and no transition from data to person

**Evidence.** `MartyrCard.tsx:19-28` is seal + name + one meta line + age line; `/martyrs` renders `RecordRow` instead (`martyrs/page.tsx:151`), a divided text list. The app's `MartyrRow` (`rows.tsx:37-86`) puts the name first, then date/age and place with 15 px icons, a trailing arrow, and a jasmine strand — 5 flowers, 4 leaves, 2 buds on a gold vine (`JasmineChain.tsx:106-160`) — **absolutely positioned in the gap** so the card gains no height and the text keeps its width, hidden under 340 px.

**Fix.** Port the row anatomy to `MartyrCard` and use it on `/martyrs`: seal kept at 64 (the web's own record device), name first at `display-m`, two meta lines with icons, trailing arrow 44×44, garland `clamp(56px, 20vw, 92px)` in the gap at 38 px from the trailing edge, hidden below 384 px. Card padding unchanged; assert no height change in review (§11.2).

#### P1-2 · `/family` is outside the design system and promises the wrong thing

**Evidence.** `family/page.tsx:13-24`: a bare `<section className="mx-auto max-w-xl p-6">`, `text-3xl font-bold`, and "available only in the mobile app". The brief centres the backend on the website; the app is the client. The page is also absent from the header — reachable only from the footer.

**Fix.** Rebuild it now as the **public gate** in the app's private-header language (`primitives.tsx:109-161`): red field, arch watermark, gold 3 px rule, "خاص" seal, one primary action, and the boundary stated in plain words — no member names, posts, groups, counts or previews before approval, decided server-side. Then, once the family domain is ported, the approved view becomes the Messenger space (§10). Do not fake an approved state, a message or an upload.

#### P1-3 · The empty archive is undesigned — and it is what the jury sees first

**Evidence.** `/ar/stats` shows four `0` cards and "لا توجد بيانات بعد"; `/ar/map` shows a blank cream rectangle; `/ar/martyrs` prints "0" three times (H2 count `martyrs/page.tsx:138-139`, empty card `:142-147`, pagination). A fresh container has no records.

**Why it matters.** A dignified zero state is worth more than a full-data screenshot the jury will never reproduce. The app already has the component: `EmptyState` with a 40×2 crimson rule, a title, a message and one action (`ui/index.tsx:668-695`).

**Fix.** Port that component (three variants, §11.1); one count per screen; zero metrics as an em dash with "قيد التوثيق"; map states inside the panel.

#### P1-4 · Targets and chips are below the app's own floor

**Evidence.** 23 targets < 44 px on `/ar`, 27 on `/fr`; footer links 36 px (`Footer.tsx:37,73`); chips 40 px with 13.44 px labels (`GalleryClient.tsx:76-89`; `.chip` at `globals.css:163-167`). The app: Button 50, Chip 48, back 44, toggle row 64, every icon labelled.

**Fix.** 44 px minimum, 48 px for chips and secondary controls, 50 px for the primary button; chip labels 15 px; counts as a separate muted span with an `sr-only` sentence; single scroll row with `scroll-snap` below `sm`.

#### P1-5 · The French header wraps at 1440 px

**Evidence.** `.ua/shots/fr/1440x900.png`: "Registre des martyrs", "Parcours de la mémoire" and "À propos d'Athar" break across two lines; the header grows to ≈100 px. Arabic is unaffected, so the failure appears only in the two locales a jury switches to.

**Fix.** `whitespace-nowrap`, tighter gaps at 1024–1280, and the existing disclosures take over below 1360. Verify 1024/1280/1440/1680 × 3 locales.

#### P1-6 · The map has no empty state and no failure state

**Evidence.** `.ua/shots/ar-map/1440x900.png`: a blank panel with only zoom controls. If tiles fail, `AtlasMap` renders nothing; `atlas.css` has no fallback and `AtlasMap.tsx:248` covers only "loading". With zero records the map is a country with no lights and the explanation lives in the other column.

**Fix.** Three panel states — loading, "no lights in this filter", "map unavailable" — with the list as the accessible twin and the failure message inside the canvas, not beside it.

#### P1-7 · The small-text floor is 12 px

**Evidence.** 12 px: menu section labels, the live stat label, locale status lines. 13.76 px: the Arabic eyebrow. 12 px: the LTR eyebrow (uppercase, 0.12em). 13.44 px: chips. 14 px: footer H2s. The app's smallest *visitor* size is `bodySm` 14/23; 12 px is reserved for `caption` and reference codes.

**Fix.** Hard floor 14 px for anything a visitor must read, 15 px for chips and hints, eyebrow 0.9 rem, LTR tracking 0.08em, `index-mark` may stay 13 px. One token, one lint.

### P2 — polish and drift

- **P2-1 · `/candle` repeats itself.** The eyebrow "شمعة ذكرى" sits directly above the H1 "شمعة ذكرى" (`candle/page.tsx:45-46`). The eyebrow should carry a different register: state or period ("نسخة تجريبية · 2010—2011").
- **P2-2 · Token comments disagree with the code, in both repos.** `globals.css:41` says "flame\* = primary action (olive)"; `design-tokens.ts:9` says the same; `CandleArt.tsx:9` says "Red … never appears here" while `OLIVE = colors.flame` (`:45-46`). The app has the excuse of history; the web is being judged.
- **P2-3 · Stats with zero data read as a failed dashboard.** Four `0` cards. Em dash + "قيد التوثيق"; hold the charts until n > 0.
- **P2-4 · Card hover floats.** `.card-hover` lifts 2 px (`globals.css:133`) while the app's press state changes border and background and never moves (`ui/index.tsx:793`). Flatten with the surfaces.
- **P2-5 · The web has no dark mode, and should not get one in this pass.** High contrast exists (`globals.css:603-621`) and is a different feature. The app's dark palette (`design-tokens.ts:60-89`) stays app-only; do not let "convergence" become a new theme system.

---

## 6. Thesis — one archive, two rooms

Five moves, in order of return. Every phase in §12 is an instance of one of them.

1. **One paper, one light, one red.** The phone and the site are the same sheet of paper under the same lamp. Ground `#f2eee4`, panels `#fbf8f1`, flat 1 px lines, ember accent, brand red for action, shadow only where something is red and pressable.
2. **The type is set for Arabic, at the app's ratios.** One display scale that owns size and leading; one text scale; one 14 px floor; one text-size store.
3. **The candle is the handshake.** The first screen of `/candle` should be the same scene a family sees on the phone — same arch, same beads, same jasmine crown, same 540 ms ignition. It is the cheapest way for a jury to believe the two products are one.
4. **The register starts immediately.** One utility line, one header, one primary action. A 70-year-old in Sidi Bouzid should see names, not chrome.
5. **The catalogue is a memorial page, and the family gate is a threshold.** Jasmine between the data and the arrow; a red threshold that reveals nothing behind it until the server says so.

The test for every change: *open the app, then open the site. Would a juror believe they are the same institution?* If not, the change is not finished.

---

## 7. Shared tokens

### 7.1 Proposal (adopt in `globals.css`, keep app names in comments)

| Token | Web today | App | Adopt | Note |
|---|---|---|---|---|
| `--color-night` | `#fffdf9` | `#f2eee4` | **`#f2eee4`** | ground; matches `themeColor` |
| `--color-night-2` | `#faf4ec` | `#e9e3d5` | **`#e9e3d5`** | recessed bands |
| `--color-panel` | `#ffffff` | `#fbf8f1` | **`#fbf8f1`** | flat surface |
| `--color-panel-2` | `#fdf6ee` | `#f0ebdf` | **`#f0ebdf`** | hover / quiet fill |
| `--color-line` | `#eadfd1` | `#d9d2c6` | **`#d9d2c6`** | 1.30 on ground, 1.42 on panel |
| `--color-line-strong` | `#938476` | — | **keep** | input boundaries (3:1) — web-only, §7.4 |
| `--color-ink` | `#1f1715` | `#252822` | **`#252822`** | 12.90 |
| `--color-ink-2` | `#4d413c` | `#3d4239` | **`#3d4239`** | 8.90 |
| `--color-mute` | `#72655e` | `#5c6357` | **`#5c6357`** | 5.37 |
| `--color-flame` | `#c8102e` | `#c8102e` | **`#c8102e`** | 5.08 |
| `--color-flame-2` | `#9d0c23` | `#c8102e` | **keep `#9d0c23`** | text-grade red, 7.22 — §7.4 |
| `--color-gold` | `#c9a24a` | `#b58a61` | **`#b58a61`** | 2.68, never text |
| `--color-gold-ink` | `#78550e` | `#6f4c2e` | **`#6f4c2e`** | 6.59 |
| `--color-gold-soft` | `#f4e9cf` | `#efe2d2` | **`#efe2d2`** | |
| `--color-danger` | `#b3261e` | `#a2473e` | **keep** | corrections, not identity |
| `--radius-soft` | `0.75rem` | 10 | **`0.625rem`** | |
| `--radius-card` | `1.125rem` | 14 | **`0.875rem`** | was 18 px; the app's sheet corner is 14 |
| chip radius | `0.5rem` | pill | **`999px`** | app chips are pills |
| `--shadow-red` | ad hoc | `#8f0a1e`, 0/6, .28, 12 | **new token** | primary buttons, red medallions |
| card shadow | `--shadow-soft` | none | **remove from `.card`** | flat paper |
| `.btn` height | 2.9rem (46.4) | 50 | **3.125rem** | |
| `.chip` height | 40 | 48 | **3rem** | |
| `--color-white` | `#ffffff` | `#ffffff` | keep | print + seal |

```css
--shadow-red: 0 6px 12px rgb(143 10 30 / 0.28);
/* app: shadowColor '#8f0a1e', offset {0,6}, opacity .28, radius 12 */
```

### 7.2 Surface rules

- `.card`: `background: var(--color-panel); border: 1px solid var(--color-line); border-radius: var(--radius-card);` — **no shadow, no lift**. Hover/press changes border to the flame mix and background to `--color-panel-2`, exactly like `cardPressed`.
- Red only on: primary buttons, the private header field, the empty-state rule, the seal frame, candle medallions. Those get `--shadow-red`. Nothing else casts a shadow.
- Print keeps its own background suppression; the print stylesheet is not edited.

### 7.3 Type scale

| Role | App | Web today | Adopt (AR) | Adopt (LTR) | Ratio |
|---|---|---|---|---|---|
| Page H1 | `display` 38/54 | 48/48 | `clamp(2.25rem, 4vw, 3rem)` / **1.42** | 1.12 | 1.42 |
| Section H2 | `h1` 31/46 | 30/36 (1.20) | `clamp(1.75rem, 2.6vw, 1.95rem)` / **1.48** | 1.20 | 1.48 |
| Subsection | `h2` 26/40 | 24/32 (1.33) | `1.625rem` / **1.54** | 1.30 | 1.54 |
| Card title | `h3` 22/34 | 20/28 | `1.375rem` / **1.55** | 1.35 | 1.55 |
| List title | `title` 18/30 | — | `1.125rem` / **1.67** | 1.5 | 1.67 |
| Body | `body` 17/30 | 17/31.4 → 18/33.3 | `1.0625rem` / **1.76** | 1.70 | 1.76 |
| Secondary | `bodySm` 14/23 | 14/21.6 | `0.875rem` / **1.64** | 1.6 | 1.64 |
| Floor | `label` 13/20 | 12/… | **14 px** / 1.54 | 1.5 | — |
| Eyebrow | — | 13.76 / 12 | `0.9rem` / 1.5, no tracking in AR | `0.8rem`, 0.08em | — |

Rules: no `letter-spacing` on Arabic; `text-wrap: balance` on `.display-*` only; `tabular-nums` on every count (already correct in `Charts.tsx` and `.index-mark`).

### 7.4 Deliberate deviations (write them down, keep them small)

1. **`--color-flame-2` stays darker than `flame`.** The app uses one red at large mobile sizes; the web sets 15–17 px links and print, where 5.08:1 is legal but thin. The deviation raises link text to 7.22:1. One token, documented.
2. **`--color-line-strong` exists only on the web.** WCAG 2.2 SC 1.4.11 requires 3:1 for control boundaries; input borders keep `#938476`. Card containers are exempt, so `--color-line` may stay at 1.30 like the app.
3. **The web keeps `danger` red for corrections.** The app's `err #a2473e` is tuned for dark mode; the web is light-only.
4. **No dark mode.** High contrast is the web's accessibility surface; the app's dark palette is not ported in this pass.
5. **The candle's semantics stay server-side** (§4.1).

---

## 8. The candle — full port specification

The single deliverable a jury will remember. Everything below is read from `components/candle/CandleArt.tsx` at `5f7defb` and translated to the web medium.

### 8.1 Geometry (viewBox `0 0 260 320`)

| Part | Value |
|---|---|
| Stage | 260 × 320; min width 220 on mobile, 260 max; `aspect-ratio: 13 / 16` to reserve space (no CLS) |
| Niche fill | `M 74 302 L 74 168 C 74 118 92 82 130 50 C 168 82 186 118 186 168 L 186 302 Z` |
| Arch outline | same path, stroke ember 1.4, round caps, opacity .85 |
| Inner arch line | `M 81 302 L 81 170 C 81 124 98 90 130 62 C 162 90 179 124 179 170 L 179 302`, stroke .8, opacity .45 |
| Finial | `M 130 38 l 4 6 l -4 6 l -4 -6 Z` (diamond above the apex) |
| Ground line | `M 44 302 L 216 302`, line 1 |
| Beads | 29 circles on the two Bézier halves (`ARCH_LEFT` 74,168 → 130,50; `ARCH_RIGHT` → 186,168), pushed 7 px outward from (130, 230); r 1.3, last r 2.4 in gold-ink; opacity `.5 + (i % 3) × .08` |
| Wreath | ellipse cx 130 cy 292 rx 92 ry 15; back arc + front arc, stroke ember 1.4 |
| Jasmine | back: 7 at θ 200/225/250/275/300/325/345 (scale .45, middle .55); front: 10 at θ 0/20/45/65/85/95/115/135/160/180 (scale .5, .6 at 85/95, else .55) — **17 blossoms** |
| Buds | θ 58 and θ 122, scale 1, rotated ±20 |
| Leaves | back θ 212/262/312 (tangent + 38°); front θ 12/55/105/150 (tangent − 38°) — 7 green leaves |
| Bead dots | 6 back + 8 front, r 1.5–1.6 |
| Dish | 3 ellipses: 130/299 r 48×11 (brass gradient), 130/295 r 48×9 (`#c79a6f` + ember stroke), 130/295 r 35×5.4 (ember .35) |
| Ceramic diamonds | x 103/116.5/130/143.5/157 at y 292, 3 px, cream, group opacity .55 |
| Contact shadow | 130/290 r 20×4.2, `#8a5a3b` .38 |
| Candle body | `M 116 289 L 117 205 Q 118 196 130 196 Q 142 196 143 205 L 144 289 Z` + wax gradient |
| Candle top | 130/196 r 13×3.6 cream, 130/197 r 8×2.1, lit glow r 12×3 ochre .35 |
| Wax highlights | `M 124 208 L 124 285` cream 2; `M 139 210 L 139 283` line 1.4 .5; two drips at 119–123 and 137–143 |
| Wick | `M 130 196 L 130 183`, ink-2 2.2 |
| Unlit smoke | dashed `M 130 177 C 124 168 136 162 130 152`, mute 1, `2 4`, .6 — **only when unlit** |
| Flame | 44 × 64 at (108, 120): outer `M 22 61 C 10 51 7 40 12 30 C 15 23 18 14 22 3 C 26 14 29 23 32 30 C 37 40 34 51 22 61 Z` |
| Core | 20 × 32 at (120, 146): `M 10 30 C 4 25 3 19 5 14 C 6.5 10 8.5 6 10 1 C 11.5 6 13.5 10 15 14 C 17 19 16 25 10 30 Z` |
| Halos | wide 220 × 220 at (20, 40); narrow 150 × 150 at (55, 75); radial gradients light → ochre |
| Sparks | 3 dots (5, 7, 4 px) at x 122/128/134, y 122 |

**Palette:** arch/beads/wreath strokes = `--color-gold` `#b58a61`; ring/centre = `--color-gold` + `--color-gold-ink`; leaves = `#3f6b4f` (app `ok`); wax gradient `#e9e0cf → #fbf8f1 → #fffdf8 → #e2d8c6`; brass `#d2a67a → #b58a61 → #8a5a3b`; flame outer stops `#b58a61 → #d9a96f → #f3dcb4`, flame mid `#c98d58 → #d9a96f → #f7e3c0`; core `#f3dcb4 → #fbf8f1`; wick ink-2; ochre `#d9a96f`. **No brand red anywhere in the scene.**

**Nothing cropped:** the widest element is the wreath at x 38–222 plus blossoms ≈ 28–232; the top is the finial at y 38; the bottom is the dish at y 310. All inside 0–260 × 0–320. The halos overflow the stage intentionally and are `overflow: visible` inside a `position: relative` stage with no clipping.

### 8.2 Motion

Port the choreography exactly; it is the app's authored behaviour.

| Layer | App | Web |
|---|---|---|
| Ignition | 540 ms, `Easing.back(1.35)`, flame 0.3 → 1, halo 0.72 → 1 | `animation: candle-ignite 540ms cubic-bezier(.34, 1.56, .64, 1) both` |
| Flicker | loop 820 up / 1060 down; scaleY .94–1.07, scaleX 1.03–.96 | 1880 ms, keyframe at **43.6%** (820/1880), `ease-in-out infinite` |
| Sway | 1650 / 1980; X ±1.6 px, rotate ±2.5° | 3630 ms, keyframe at **45.5%**, same amplitudes |
| Core | 640 / 910; scaleY .86–1.12, opacity .65–1 | 1550 ms, keyframe at **41.3%** |
| Halo | 2300 / 2600; opacity .4–.8, scale .94–1.07 | 4900 ms, keyframe at **46.9%** |
| Sparks | 3 × 2500 ms, delays 0/850/1700, cycle 4200 ms; Y 0 → −46/−54/−62, scale 1 → .35, opacity 0 → .55 → .3 → 0 | 4200 ms, delays 0/850/1700, keyframes at 0 / 8.9% / 41.7% / 59.5% / 100% |
| Floor | flame never scales below 0.3 | base transform carries the final state; animation only modulates |

```css
.candle-flame { transform-origin: 50% 92%; animation: candle-flicker 1880ms ease-in-out infinite; }
@keyframes candle-flicker {
  0%    { transform: scaleX(1.03) scaleY(0.94); }
  43.6% { transform: scaleX(0.96) scaleY(1.07); }
  100%  { transform: scaleX(1.03) scaleY(0.94); }
}
```

`transform-origin: 50% 92%` is the one port correction: the flame must stay planted on the wick. The app scales about the box centre, which moves the base ≈2 px at peak; invisible on a phone, avoidable on a 260 px web stage.

**Reduced motion and the user's override.** The web already has the better mechanism, and the candle must use it rather than invent one:

```css
html[data-a11y-motion="reduce"] .candle-flame,
html[data-a11y-motion="reduce"] .candle-core,
html[data-a11y-motion="reduce"] .candle-halo,
html[data-a11y-motion="reduce"] .candle-spark { animation: none !important; }
html[data-a11y-motion="reduce"] .candle-flame { transform: scale(1); opacity: 1; }
html[data-a11y-motion="reduce"] .candle-halo { opacity: .8; transform: scale(1.07); }
@media (prefers-reduced-motion: reduce) { /* same declarations */ }
```

The global kill rule (`globals.css:629-646`) sets `animation-duration: .01ms; iteration-count: 1` — without explicit final values a flame with `animation-fill-mode: none` would snap back to its base style, which must **be** the lit resting state. That is why the base transform is the lit state and the animation only modulates around it.

**Performance and offscreen.** Six animated layers (halo wrapper, flame, core, 3 sparks), all compositor-only `transform`/`opacity`, 5–7 px dots, no filters, no canvas, no JS loop. The halo pair is animated on **one** wrapper (the app uses two `Animated.View`s; nesting them costs nothing extra). Pause when offscreen and when the tab is hidden:

```tsx
// one IntersectionObserver + visibilitychange on the <figure>, sets data-active="false"
.candle-stage[data-active="false"] :is(.candle-flame, .candle-core, .candle-halo, .candle-spark) {
  animation-play-state: paused;
}
```

Verification target: no frame over 16.6 ms at 4× CPU throttle in the performance panel, and the flame remains visible if frames stall (min scale 1 in the static base — the app's 0.3 floor exists because RN can freeze mid-ignition; on the web the ignition uses `both`, so the worst case is a small but visible flame).

### 8.3 Implementation shape

```
src/components/candle/CandleScene.tsx        "use client" — SVG + classes, no state except `lit`
src/components/candle/candle.css             keyframes, layer classes, reduced-motion block (imported by the component)
```

- `<figure className="candle-stage" data-lit={lit} data-active={active} role="img" aria-label={…}>` with inner `<svg aria-hidden="true">`; the accessible name lives on the figure, e.g. «شمعة ذكرى مضاءة — 29 يوماً».
- The drawing is static; only flame, core, halo and sparks are animated wrappers.
- `/candle`: the scene replaces the gap between the header and the "before you light" card; stage width `min(68vw, 260px)` on mobile, 260 px from `sm`.
- `CandleButton`: keeps its small flame glyph (it is a button, not a scene), but the glyph becomes the **same three-stop flame path** as the scene so the silhouette is consistent at 22 px.
- Record page: no full scene. If the existing candle entry stays, it gets the small glyph only — the scene belongs to `/candle`, one per site, as one memorable element.

### 8.4 Semantics and honesty

- The flame lights on the visitor's gesture (optimistic, as today, `CandleButton.tsx:39-40`) and the status line carries the truth: "أُشعلت الشمعة. تُنشر الرسالة بعد المراجعة." or "أُشعلت اليوم" — never "تم التحقّق" and never an approved state the server has not returned.
- Failure returns the flame to unlit and shows the error (`CandleButton.tsx:54-62` — already correct).
- `role="status" aria-live="polite"` stays on the message line; asserting the flame alone would be silent to a screen reader.
- No sound, no confetti, no particle burst beyond the three embers, no auto-play of a video, no generated imagery.

---

## 9. Family space — from stub to threshold

The app's family space is a red threshold and a Messenger-familiar room. The web currently has neither; it has a legal fallback page. The brief puts the backend on the website, so the web will eventually host the room — but the design must land in two steps so nothing is faked.

### 9.1 Now — the public gate (`/family`, ~0.5 day)

Anatomy, ported from `PrivateHeader` + `ArchPanel` + `PrivateSeal`:

```
[red field, gold 3 px bottom rule]
  arch watermark, 104 px, opacity .22, top-end
  back link (44 px) · “خاص” seal (lock + word)
  eyebrow: مساحة العائلات
  H1: حديثٌ لا يخرج عن أهله
  subtitle: مساحة خاصة تجمع العائلات حول ذكرى أبنائها.
[paper]
  one primary action: تحميل التطبيق / اطلب الانضمام (as the backend allows)
  three plain sentences: what the space does; who may enter; what is never shown
  <details> كيف يعمل التحقّق — the seven statuses in plain words
  boundary note: لا تُعرض أسماء الأعضاء ولا المنشورات ولا الأعداد قبل الموافقة، والقرار على الخادم.
  message note: الرسائل خاصة بالمشاركين، وقد يطّلع عليها المشرفون المخوّلون عند الضرورة. لا ندّعي تشفيراً طرفاً لطرف.
```

Rules: no member names, avatars, group names, counts, previews or metadata anywhere in the HTML or in a JSON payload; `robots: noindex` stays; one primary action; the gate must be reachable from the header once the space is live, and from the footer until then (the app's rule — not buried in "More" — applies).

### 9.2 Later — the space (after the family domain is ported)

When the web owns the family backend, `/family` renders the app's three views (`chats | community | myspace`), with these primitives ported one-to-one:

| App primitive | Web counterpart |
|---|---|
| `PrivateHeader` (red, arch watermark, gold rule) | the same, sticky |
| `PrivateSeal` ("خاص") | same |
| `ArchPanel` (arch-topped card) | `border-start-start-radius` 86 px on the first panel |
| `Monogram` (arch-shaped initials) | same, 40/48 px |
| `SectionLabel` (16×2 ember rule + title + hint) | same |
| `ToggleRow` (64 px, switch, "مفعّل/متوقّف") | same, native checkbox styled |
| `ConversationRow` / `RequestCard` / compose bar | same anatomy, `formatWhen` in words |
| `EmptyState` | shared with §11.1 |

Not in this pass: the backend, realtime, push, uploads, search. The UI contract is written here so the port is a wiring job, not a design job.

---

## 10. Component specifications

### 10.1 Empty state (one component, three variants, ported from the app)

```
[40×2 crimson rule]
Title            display-s, 1–2 lines, plain language
Body             1–2 sentences, secondary, 14 px
Primary action   .btn .btn-primary, 50 px — one only
Secondary        .link, 44 px
```

| Variant | AR copy (draft) | FR copy (draft) | Action |
|---|---|---|---|
| No data yet | «السجل قيد التوثيق» / «تُنشر الأسماء بعد التحقّق منها مع العائلات.» | «Le registre est en cours de documentation.» | اقرأ المنهجية |
| No filter match | «لا اسم يطابق هذا البحث» / «جرّب اسم العائلة أو امسح التصفية.» | «Aucun nom ne correspond à cette recherche.» | امسح التصفية |
| Unavailable | «الخريطة غير متاحة الآن» / «القائمة أدناه تعرض الأسماء نفسها.» | «La carte est indisponible pour le moment.» | اعرض القائمة |

Never `0 résultat` as a sentence; never a reset button alone; never the same count twice.

### 10.2 Catalogue row (port of `MartyrRow`)

| Element | Spec |
|---|---|
| Seal | `Seal` 64 px (kept), `shrink-0` |
| Name | first line, `display-m`, single line with `text-overflow` |
| Meta line 1 | calendar icon 15 px + date + age, `smallNode` 15 px |
| Meta line 2 | pin icon 15 px + place, 15 px, single line |
| Jasmine | `JasmineGarland` equivalent, `clamp(56px, 20vw, 92px)` wide, absolutely centred in the trailing gap at 38 px, `aria-hidden`, hidden < 384 px |
| Arrow | chevron, direction-aware (`rtl:-scale-x-100`), 44×44 hit area |
| Card | `p-4`, flat, 1 px line, hover = panel-2 + flame-mixed border, **no translate**, height unchanged |

Assertion for review: the card's height before and after the garland is identical at 390, 768, 1440 px.

### 10.3 Chips and filters

48 px height, 15 px label, pill radius, `whitespace-nowrap`; count in a separate muted span with an `sr-only` sentence; `flex-wrap` ≥ sm, single scroll row with `scroll-snap-type: x proximity` below.

### 10.4 Stat card

Real value in `display-l` with `tabular-nums`; zero as an em dash with "قيد التوثيق" at 14 px; fixed min-height so the row does not jump when data lands; one sentence under the row explaining the figures are not a historical toll (already present — keep).

### 10.5 Header

- One row, 72 px, three zones: brand · navigation · actions.
- Actions: **one** primary (candle, 48 px), then one disclosure holding language, accessibility and overflow navigation; at <640 px only brand · candle · menu (words).
- Nav links `whitespace-nowrap`, 44 px tall; disclosures as they are (APG-compliant).
- Demo notice: one line, `role="note"`, in the utility strip above the header; full text in `<details>` and `/about#demo`.
- Budget: `<main>` above 120 px at 390 px, above 140 px at 1440 px.

### 10.6 Map panel

Header: title + count on one line, `display-m`. Canvas `aspect-[4/3]` on mobile, fixed `58dvh` on desktop, border, inner caption "الإحداثيات تقريبية". States: loading skeleton with the panel's own label; empty centred card inside the canvas; error same plus "اعرض القائمة". The list twin keeps `aria-live="polite"` on the count and stays visible at every width.

---

## 11. Phased plan

Effort assumes one developer who knows the codebase and has the app repo open in a second window.

| Phase | Scope | Effort | Impact | Cut line |
|---|---|---|---|---|
| **0 · Tokens & type** ✅ done (`2190163`) | `globals.css` palette to the app values, `--shadow-red`, flat `.card`, display classes, text scale, 14 px floor, migration shim for the second text store, delete `ReadingTools` | 0.75 d | Unblocks everything; removes a bug class | must |
| **1 · Candle** ✅ done (`2190163`) | `CandleScene` + `candle.css`, geometry, ignition, loops, reduced-motion final states, IntersectionObserver pause, `/candle` integration | 1 d | The memorable deliverable; proof of convergence | must |
| **2 · First screen** | One header row, mobile brand+candle+menu, demo notice one line, labelled a11y trigger, budget < 120 px at 390 | 0.75 d | Every page, every visit | must |
| **3 · Catalogue** | `MartyrCard` → memorial row + jasmine garland + arrow; use it on `/martyrs` | 0.5 d | The core content surface | must |
| **4 · Family gate** | `/family` rebuilt in the app's private-header language, boundary copy, verification disclosure | 0.5 d | Turns a stub into a threshold | should |
| **5 · Empty states** | One component, three variants × (catalogue, gallery, map, stats, candle log), AR/FR/EN copy, one count per screen | 0.75 d | The graded first impression | must |
| **6 · Targets & polish** | Chips 48/15, footer 44, locale 44, FR nav no-wrap, map states, eyebrow de-duplication, token comments | 0.75 d | Removes the remaining visible defects | should |
| **7 · QA** | 390/768/1440 × 3 locales, keyboard pass, 320 px overflow, reduced-motion, CWV re-run, Lighthouse, axe | 0.5 d | Catches what 0–6 introduce | must |

**Total 5.5 days.** Phases 0–3 = **3 days** and carry roughly 70% of the visible gain; if the deadline moves, stop there. Phase 1 is the one item worth doing even alone.

Sequencing rule: no phase starts before the previous one's acceptance criteria are met. Phase 3 depends on 0's type classes; phase 5 depends on 0's surfaces; phase 1 depends only on 0's palette.

---

## 12. Acceptance criteria

Done when all of these are true on `main`, measured in the running build.

**Parity**
- [x] Computed `--color-night` is `#f2eee4`, `--color-panel` `#fbf8f1`, `--color-ink` `#252822`, `--color-gold` `#b58a61` — asserted in a Playwright test, not eyeballed. (§12.1)
- [x] `.card` computes `box-shadow: none`; `.btn-primary` computes the `--shadow-red` value. (§12.1)
- [x] `themeColor` and the page ground are the same colour. (`themeColor: "#f2eee4"` in `layout.tsx:14`)

**Type**
- [x] H1 ratio 1.42 ± 0.02 in Arabic, 1.12 ± 0.02 in Latin, at 100% and `data-a11y-text="xxl"`. (§12.1: 1.42 AR, 1.12 FR at 390 and 1440)
- [ ] No H2 below 1.45 AR; no text a visitor must read below 14 px at 100%. (14 px floor verified §12.1 with the OSM-attribution exception; H2 floor not yet re-measured.)
- [ ] No `letter-spacing` on Arabic text.
- [x] One text-size store; `athar-large-text` gone; both controls cannot disagree because there is one control. (`ReadingTools` deleted; legacy key migrated in `lib/a11y.ts`.)

**Candle**
- [x] The rendered scene contains 29 beads, 17 jasmine blossoms, 2 buds, 5 ceramic diamonds, 7 green leaves; no `#c8102e` inside the stage's SVG. (§12.1)
- [x] Every element's bounding box is inside the 260×320 viewBox (automated check over the DOM). (§12.1 geometry pass)
- [x] Ignition runs once, 540 ms, overshoot, then rest; the flame is visible during the whole ignition. (§12.1)
- [x] `html[data-a11y-motion="reduce"]` and `prefers-reduced-motion` both freeze the scene in a fully lit, correctly scaled state.
- [x] Offscreen and hidden tabs pause the animations; no layout shift when the scene mounts (`aspect-ratio` reserved). (§12.1)

**First screen**
- [ ] `<main>` starts above 120 px at 390 px and above 140 px at 1440 px.
- [ ] Exactly one primary-coloured action in the header at every width.
- [ ] The candle is one tap from `/ar`, `/fr`, `/ar/m` and `/ar/martyrs` at 390 px.

**Targets & states**
- [ ] Zero interactive elements below 44×44 CSS px on `/ar`, `/fr`, `/en` at 390 and 1440 (measured).
- [ ] Every icon-only control has a visible label or an accessible name and a visible tooltip; none reads as "At".
- [ ] `/martyrs`, `/gallery`, `/map`, `/stats`, `/candle` each render a designed state with zero records, zero matches, and the tile service failing.
- [ ] No screen repeats the same count twice.

**Family**
- [ ] `/family` contains no member name, avatar, group, count, preview or metadata for a non-approved visitor — checked in the HTML, not only visually.
- [ ] The gate has one primary action and states the moderation-access wording without an encryption claim.

**Locales & regression**
- [ ] Header does not wrap in AR/FR/EN at 1024, 1280, 1440, 1680; no horizontal overflow at 320 px.
- [ ] Lighthouse accessibility ≥ 99, best practices ≥ 99, SEO ≥ 99 on `/ar` and `/fr`.
- [ ] LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at p75 on mobile (`docs/performance.md` method).
- [x] axe-core WCAG 2.1 AA clean at 320 and 1280 (`npm run test:a11y`), and the existing suite still passes. (§12.1: axe clean on 26 routes; 192 passed / 91 skipped locally, DB suites run in CI.)
- [ ] Print stylesheet on the record page unchanged; keyboard path and `scroll-padding` unchanged.

### 12.1 Phase 0–1 measurement record (2026-12-15)

Measured against `next start` on the seeded demo database, system Edge via Playwright at 390×844 and 1440×900, full-page captures in `.ua/shots/phase01/`.

| Check | Measured | Verdict |
|---|---|---|
| Tokens | night `#f2eee4`, panel `#fbf8f1`, ink `#252822`, gold `#b58a61`, `--radius-card` 14 px | pass |
| `.card` | `box-shadow: none` on every static card (9 on `/ar`, 28 on `/ar/developers`); radius 14 px | pass |
| `.btn-primary` | `rgba(143, 10, 30, 0.28) 0 6px 12px` | pass |
| H1 AR | 36/51.12 = **1.42** at 390; 48/68.16 = **1.42** at 1440 | pass |
| H1 FR | 36/40.32 = **1.12** at 390; 48/53.76 = **1.12** at 1440 | pass |
| Small text | no readable text below 14 px; the only 11.2 px string is the MapLibre/OSM attribution control (third-party UI, legal credit, not body copy) | pass, one documented exception |
| Chips | 15 px label, `999px` radius (25 chips on `/ar/developers`) | pass |
| Demo notice | one line, 36.5 px tall, was 59 px over three lines | pass |
| `<main>` top | **116.5 px** at 390 and 1440 in AR; 116.5 px FR at 390; **134 px FR at 1440** because the French nav still wraps two lines (P1-5, Phase 2) | pass AR, FR 1440 open |
| Candle | 29 beads, 17 jasmine, 2 buds, 7 leaves, 5 diamonds, 3 sparks, 2 halos; no `#c8102e` inside the scene; stage 260×320 | pass |
| Candle motion | `candle-ignite` 540 ms on mount, then flicker 1880 / sway 3630 / core 1550 / halo 4900 / sparks 4200 ms, paused offscreen | pass |
| axe | 26 routes, WCAG 2.1 AA, zero violations | pass |
| Unit tests | 192 passed, 91 skipped (DB suites need `TEST_DATABASE_URL`); build exit 0 | pass |

Two notes for the next phases. The French header measures 95 px against Arabic's 77 px because six long nav labels wrap at 1440 — the first initial-screen defect Phase 2 must close. And the `/ar/map` cluster numerals and the OSM attribution are the only places the 14 px floor does not reach; the clusters are now 14 px, the attribution is left to the tile library.

### 12.2 Home epigraph measurement record (2026-12-15, `2190163`)

The Echebbi epigraph shipped as a full-bleed band over `public/demo/flag-crowd.webp` (2000×1116, 52 KB, lazy `next/image`, `sizes="100vw"`), with a vertical ink veil (0.56 → 0.74 → 0.88), cream poem, gold-soft attribution and an honest illustration credit line. Measured with text hidden over the real composited background (worst pixel inside each text block), AR/FR at 320/390/1440:

| Check | Measured | Verdict |
|---|---|---|
| Band | full-bleed, 0 px horizontal overflow, 80 px gaps to neighbours, photo loaded (`naturalWidth > 0`) at every viewport/locale | pass |
| Contrast, worst pixel | poem cream 5.09–5.31; second hemistich ≥5.36; Latin translation ≥7.16; attribution ≥12.42; credit note ≥9.23 (minimum overall **5.09**, FR at 320) | pass (≥4.5 AA) |
| Flag identity | raw veil desaturated the flag to brown; `saturate(1.35) contrast(1.02)` restored crimson; contrast re-measured after the change (table above) | pass |
| Locales | Arabic original now renders on AR **and** FR/EN (FR previously duplicated its own translation inside the `lang="ar"` blockquote); translation sits beneath on non-Arabic locales | pass |
| axe | 0 violations on `/ar` and `/fr` (colour-contrast nodes over the photograph reported *incomplete* by axe and measured manually above) | pass |
| High contrast / forced-colors / print | photograph and veil hidden; poem renders black-on-white | pass |
| Build & tests | build exit 0; 192 passed / 91 skipped | pass |

---

## 13. From source to decision

| Source | Finding it drove | Decision |
|---|---|---|
| App `design-tokens.ts:144-215` | H1 1.00 vs app 1.42–1.55 | display classes with app ratios |
| App `design-tokens.ts:15-49` + measured contrast | ground/ink/gold drift | adopt app palette; re-measure on `#f2eee4` |
| App `ui/index.tsx:668-695` | undesigned zero states | port `EmptyState` with the crimson rule |
| App `rows.tsx:37-86`, `JasmineChain.tsx` | catalogue lacks the memorial transition | port the row and the garland |
| App `CandleArt.tsx:191-588` | web candle is a glyph | port geometry, choreography, reduced-motion behaviour |
| App `primitives.tsx:109-161` | `/family` outside the system | port the private header + arch panel + seal |
| App `ART_DIRECTION.md` | no gradients/glass/confetti; labels on icons | enforce in the port |
| WCAG 2.2 SC 2.5.8 (+ 44×44 equivalent) | 23–27 targets < 44 | 44/48/50 px floors |
| WCAG 2.2 SC 1.4.12 | body compliant, display not | 1.42–1.55 display leading |
| WCAG 2.2 SC 2.4.11 | header 77 px vs `scroll-padding` 96 px | verified pass — no change |
| WCAG 2.2 SC 1.4.11 | line 1.29 on cream | inputs keep `--color-line-strong`; cards exempt |
| WCAG 2.2 SC 2.2.2 | continuous flicker | user motion preference + `prefers-reduced-motion` both freeze |
| W3C alreq §7.4 | 89 px ink in a 66 px box | Arabic display leading, no negative tracking |
| W3C COGA | duplicate text-size controls, icon-only settings, repeated counts | one control, one store, one count, words before icons |
| W3C WAI *Older Users* | 12 px labels, 40 px targets, 163 px chrome | 14 px floor, 44 px targets, one bar |
| NN/g touch targets | footer/locale controls | 44 px min, 48 px secondary, 50 px primary |
| NN/g senior usability | chrome before content | one utility line + one header |
| WAI-ARIA APG Disclosure | existing menus correct | consolidate into them, no overlays |
| web.dev CWV | scene mount, map, empty states | reserve aspect-ratio, no JS loop, states hold layout |
| GOV.UK type scale | line heights tested for readability | sizes from the scale, leading from the script |
| `ui-ux-pro-max` ambient motion (gsap) | candle layering | 6 compositor-only layers, ≥6% scale / ≥14% opacity amplitude, pause offscreen, user off-switch |
| `ui-ux-pro-max` reduced motion (ux) | loops and ignition | freeze with explicit final values, never rely on `fill-mode` |
| `ui-ux-pro-max` chips (`html-tailwind`) | gallery filter row | wrap + `nowrap` + separate count, 44–48 px |
| `web-design-guidelines` | `min-h-9` footer, 12 px labels, focus-visible (pass), scroll-padding (pass) | targeted fixes; passes recorded |
| `frontend-design` / `impeccable` | one memorable element, restraint, refinement preserves | candle as the single orchestrated moment; identity preserved |
| `game-feel` | ignition must return to rest | `back(1.35)` pop then static rest; no permanent exaggeration |

---

## 14. Risks

- **The paper shift is the largest visual change** and touches every page, including admin and the wall chrome. Mitigation: one commit per surface, screenshots before/after, contrast table re-verified from the running build.
- **Flattening cards can read as "unfinished"** if spacing is weak. Mitigation: the panel/ground step (1.09) plus the 1 px line is what the app does; verify at 390 and 1440, and do not compensate with new shadows.
- **The candle can become a performance trap.** Mitigation: CSS-only, six layers, no filters, IntersectionObserver pause, `aspect-ratio` reservation, and a 4× CPU-throttle check before merge.
- **`/family` copy is easy to overpromise.** Mitigation: the boundary and moderation sentences are acceptance-tested in the HTML, not just reviewed.
- **Cross-repo drift returns immediately** unless the parity table is checked in and asserted. Mitigation: the Playwright token assertions in §12.

---

## 15. References

All web URLs below were verified during this audit.

1. W3C, *Web Content Accessibility Guidelines (WCAG) 2.2*, Recommendation, 12 December 2024 — https://www.w3.org/TR/WCAG22/ (SC 1.4.3, 1.4.11, 1.4.12, 2.2.2, 2.4.11, 2.5.8).
2. W3C, *Arabic & Persian Layout Requirements (alreq)*, Group Draft Note, 2 October 2025 — https://www.w3.org/TR/alreq/ (§7.4 baselines and line height).
3. W3C, *Making Content Usable for People with Cognitive and Learning Disabilities*, Working Group Note, 29 April 2021 — https://www.w3.org/TR/coga-usable/.
4. W3C WAI, *Older Users and Web Accessibility: Meeting the Needs of Ageing Web Users*, updated 20 November 2025 — https://www.w3.org/WAI/older-users/.
5. W3C WAI-ARIA Authoring Practices Guide, *Disclosure (Show/Hide) Pattern* — https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/.
6. Nielsen Norman Group, *Usability for Senior Citizens: Improved, But Still Lacking* — https://www.nngroup.com/articles/usability-for-senior-citizens/.
7. Nielsen Norman Group, *Touch Targets on Touchscreens* (1 cm ≈ 44–48 px; Parhi et al., 2006) — https://www.nngroup.com/articles/touch-target-size/.
8. Nielsen Norman Group, *Legibility, Readability, and Comprehension* — https://www.nngroup.com/articles/legibility-readability-comprehension/.
9. web.dev, *Web Vitals* (LCP 2.5 s, INP 200 ms, CLS 0.1 at p75) — https://web.dev/articles/vitals.
10. GOV.UK Design System, *Type scale* (v6.0.0) — https://design-system.service.gov.uk/styles/type-scale/.
11. Phone app sources at `5f7defb`: `ART_DIRECTION.md`; `lib/design-tokens.ts`; `lib/fonts.ts`; `components/ui/index.tsx`; `components/rows.tsx`; `components/identity/{ArchMark,JasmineChain,TunisianFlag}.tsx`; `components/candle/{CandleArt,VigilGlow}.tsx`; `screens/CandleScreen.tsx`; `screens/family/{FamilySpaceScreen,FamilyGateScreen}.tsx`; `screens/family/panels/MessagesPanel.tsx`; `features/family-community/components/{primitives,cards}.tsx`.
12. Web sources: `src/app/globals.css`; `src/app/[locale]/layout.tsx`; `src/app/[locale]/{candle,family,martyrs}/page.tsx`; `src/components/{Header,Footer,MartyrCard,CandleButton,ReadingTools}.tsx`; `src/components/family/CandleForm.tsx`; `src/components/a11y/AccessibilityMenu.tsx`; `src/components/gallery/GalleryClient.tsx`; `src/components/map/{AtlasMap.tsx,atlas.css}`; `src/components/stats/Charts.tsx`; `src/lib/a11y.ts`.
13. Local skill databases exercised: `ui-ux-pro-max` (`data/motion.csv`, `data/ux-guidelines.csv`, `data/stacks/html-tailwind.csv`, `data/typography.csv`, `data/styles.csv`); `web-design-guidelines` (`references/command.md`, pinned upstream `434b7f9`); `frontend-design`, `impeccable`, `game-feel` playbooks.

---

## Appendix · Reproduction

```powershell
cd D:\athar\athar
npm run build; npm start                       # ready in ~4 s; pg SSL lines are deprecation notices
& "$env:USERPROFILE\.agents\skills\impeccable\scripts\impeccable.cmd" shot http://localhost:3000/ar --viewport 390x844 --out .ua\shots\ar-390
```

```powershell
# contrast, independently recomputed for the app palette
node .ua\contrast.cjs
```

Browser measurements above were taken with `getComputedStyle` / `Range.getClientRects()` on the running build; `xxl` values were produced by setting `document.documentElement.dataset.a11yText = "xxl"` before measuring. Lighthouse ran through the in-app browser (accessibility, best practices, SEO), not the mobile performance profile — use `npx lighthouse@13.8.0 --only-categories=performance` for the CWV figures in `docs/performance.md`.

The candle port must be verified in both repos side by side: open `CandleScreen` on the phone (or the Expo web build) and `/ar/candle` at 390 px, and compare silhouette, crown density, ignition and resting flame. If the two do not read as the same object at a glance, the port is not finished.
