# Crédits et sources

Le cahier des charges demande que toutes les bibliothèques et sources utilisées soient déclarées. Cette page les recense. Les licences ont été relevées dans le fichier `package.json` de chaque paquet installé ; les versions exactes sont figées dans `package-lock.json`.

Tout est libre et open source. Aucun service payant, aucune clé d'API, aucun CDN.

## Bibliothèques de l'application

| Composant | Version | Licence | Usage |
|---|---|---|---|
| [Next.js](https://nextjs.org) | 16.5 | MIT | cadre web (pages, routes, actions serveur) |
| [React](https://react.dev) / React DOM | 19.3 | MIT | interface |
| [Tailwind CSS](https://tailwindcss.com) (et `@tailwindcss/turbopack`) | 4.3 | MIT | styles |
| [Drizzle ORM](https://orm.drizzle.team) | 0.45 | Apache-2.0 | accès à la base, requêtes paramétrées |
| [node-postgres (`pg`)](https://node-postgres.com) | 8.23 | MIT | pilote PostgreSQL |
| [Leaflet](https://leafletjs.com) | 1.9 | BSD-2-Clause | carte interactive |
| [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster) | 1.5 | MIT | regroupement des points |
| [qrcode](https://github.com/soldair/node-qrcode) | 1.5 | MIT | QR codes (PNG, SVG) |
| [pdf-lib](https://pdf-lib.js.org) | 1.17 | MIT | QR codes et plaques en PDF |
| [JSZip](https://stuk.github.io/jszip/) | 3.10 | MIT ou GPL-3.0-or-later (utilisé sous MIT) | archive de tous les QR codes |
| [sharp](https://sharp.pixelplumbing.com) | 0.35 | Apache-2.0 (embarque [libvips](https://www.libvips.org), LGPL-3.0-or-later, bibliothèque liée dynamiquement et non modifiée) | réencodage des images, suppression des métadonnées |
| [file-type](https://github.com/sindresorhus/file-type) | 21 | MIT | détection du type réel des fichiers envoyés |
| [zod](https://zod.dev) | 4 | MIT | validation des entrées |
| [Nodemailer](https://nodemailer.com) | 10 | MIT-0 | envoi des courriels par le serveur SMTP choisi |
| [read-excel-file](https://gitlab.com/catamphetamine/read-excel-file) | 9 | MIT | lecture des fichiers Excel des comptes familles |
| [server-only](https://www.npmjs.com/package/server-only) | 0.0.1 | MIT | empêche l'envoi de code serveur au navigateur |
| [three.js](https://threejs.org) | 0.187 | MIT | rendu 3D des plaques de noms (`src/components/wall`) |
| [OTPAuth](https://github.com/hectorm/otpauth) | 9.6 | MIT | double authentification des administrateurs |

## Outils de développement

| Composant | Version | Licence | Usage |
|---|---|---|---|
| [TypeScript](https://www.typescriptlang.org) | 5.9 | Apache-2.0 | langage |
| [Vitest](https://vitest.dev) | 4.1 | MIT | tests automatisés |
| [tsx](https://tsx.is) | 4 | MIT | exécution des scripts (migration, données, import) |
| [Drizzle Kit](https://orm.drizzle.team/kit-docs/overview) | 0.31 | MIT | génération des migrations SQL |
| [ESLint](https://eslint.org) | 10 | MIT | analyse du code |
| [Playwright](https://playwright.dev) | 1.66 | Apache-2.0 | tests dans le navigateur, précalcul des images du mur 3D |
| [axe-core](https://github.com/dequelabs/axe-core) et `@axe-core/playwright` | 4.14 | MPL-2.0 | contrôles d'accessibilité automatisés |

## Infrastructure

| Composant | Licence | Usage |
|---|---|---|
| [PostgreSQL](https://www.postgresql.org) 17, extension `pg_trgm` | Licence PostgreSQL | base de données, recherche approchée |
| [Caddy](https://caddyserver.com) 2 | Apache-2.0 | serveur frontal HTTPS |
| [Docker](https://www.docker.com) / Docker Compose | Apache-2.0 | conteneurs |
| [Node.js](https://nodejs.org) 22 | MIT | environnement d'exécution |
| [Coraza pour Caddy](https://github.com/corazawaf/coraza-caddy) | Apache-2.0 | inspection des requêtes HTTP |
| [OWASP Core Rule Set](https://coreruleset.org/) | Apache-2.0 | règles de détection web |
| [FFmpeg](https://ffmpeg.org) (avec libx264) | LGPL-2.1-or-later et GPL-2.0-or-later | conversion des vidéos envoyées |
| [ClamAV](https://www.clamav.net) | GPL-2.0 | analyse antivirus des fichiers envoyés |

## Polices (hébergées sur le serveur, dans `public/fonts`, aucun appel à un service de polices)

Toutes sous **SIL Open Font License 1.1**, fichiers WOFF2 obtenus par le projet [Fontsource](https://fontsource.org) (sous-ensembles arabe et latin).

| Police | Auteur | Usage dans Athar |
|---|---|---|
| [Reem Kufi](https://fonts.google.com/specimen/Reem+Kufi) | Khaled Hosny, Santiago Orozco | titres arabes (écriture coufique des inscriptions de Kairouan) |
| [Cinzel](https://fonts.google.com/specimen/Cinzel) | Natanael Gama | titres latins, capitales lapidaires romaines |
| [Readex Pro](https://fonts.google.com/specimen/Readex+Pro) | Thomas Jockin, Nadine Chahine | texte courant (arabe et latin) |
| [Aref Ruqaa](https://fonts.google.com/specimen/Aref+Ruqaa) | Abdullah Aref | paroles des familles, citations (écriture ruqʿa) |
| [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) | Christian Thalmann (Catharsis Fonts) | repli latin de l'écriture « manuscrite » (italique) |
| [IBM Plex Sans Arabic](https://github.com/IBM/plex) | IBM, Mike Abbink, Bold Monday | repli arabe du texte courant (site et back-office) |
| [Amiri](https://www.amirifont.org) | Khaled Hosny | sous-ensemble du mot أثر dans athar-wordmark.woff2, produit avec subset-font 2.10.0 depuis amiri-arabic-700.woff2 |

## Mur des martyrs en 3D (`public/wall/monument`)

Page autonome affichée dans `/wall`. Elle n'appelle aucun service extérieur : tout est servi par le site.

| Élément | Licence | Détail |
|---|---|---|
| [three.js](https://threejs.org) r128 (`vendor/three.min.js`) | MIT, © 2010-2021 three.js authors | moteur 3D, fichier d'origine non modifié |
| OrbitControls (`vendor/OrbitControls.js`) | MIT, © 2010-2021 three.js authors | déplacement de la caméra, exemple officiel de three.js r128 |
| Polices [Amiri](https://www.amirifont.org) (Khaled Hosny), [Cinzel](https://fonts.google.com/specimen/Cinzel) (Natanael Gama), [Inter](https://rsms.me/inter/) (Rasmus Andersson) | SIL OFL 1.1 | fichiers WOFF2 hébergés dans `public/wall/monument/fonts` |
| Pierre calcaire, zelliges, inscriptions et noms gravés | — | générés par le code de la page et `scripts/wall-stone/` ; images précalculées dans `baked/` par `scripts/wall-stone/bake-monument.mjs`. Aucun matériau tiers |
| Noms affichés | — | lus dans le registre (`/api/wall/names`) ; la liste écrite dans la page ne sert que si le registre ne répond pas |

**Origine du fichier `index.html` :** À COMPLÉTER PAR L'ÉQUIPE (auteur ou outil qui a produit la première version). Il a ensuite été modifié dans ce dépôt (navigation par nom, vues cliquables, performances, liens vers le registre) avec l'assistance de Claude, voir plus bas.

Autres ressources 3D (`public/wall/gl`, détail dans `public/wall/gl/LICENSE.txt`) :

| Ressource | Licence | Source |
|---|---|---|
| Plante en pot « Potted Plant 01 » | CC0 1.0 (domaine public) | [Poly Haven](https://polyhaven.com/a/potted_plant_01), simplifiée et compressée pour Athar |
| Ciel « Kloofendal 43d Clear (Pure Sky) », `sky.hdr` | CC0 1.0 (domaine public) | [Poly Haven](https://polyhaven.com/a/kloofendal_43d_clear_puresky), éclairage uniquement |
| Stuc, pierre, zelliges, drapeau (`stucco.png`, `stone/`) | — | dessinés ou générés pour Athar ; le drapeau suit sa construction officielle (loi 99-56, 1999) |

## Citation

Le vers affiché sur la page d'accueil — « إذا الشعبُ يومًا أرادَ الحياةَ … فلا بدّ أن يستجيبَ القدرْ » — est d'**Aboul-Qacem Echebbi** (أبو القاسم الشابي), poème « La volonté de vivre » (« إرادة الحياة »), 1933. L'auteur est mort en 1934 : le texte est dans le **domaine public**. Les traductions française et anglaise affichées sont les nôtres.

## Données cartographiques

| Donnée | Licence | Source |
|---|---|---|
| Fonds de carte (tuiles) | ODbL 1.0 — © les contributeurs d'OpenStreetMap | serveur public d'OpenStreetMap par défaut ; remplaçable par un serveur de tuiles interne (`NEXT_PUBLIC_TILE_URL`) |
| Limites des 24 gouvernorats (`public/geo/tunisia.json`) | ODbL 1.0 | [geoBoundaries](https://www.geoboundaries.org), jeu gbOpen TUN ADM1 (source : OpenStreetMap / Wambacher), géométries simplifiées et coordonnées arrondies par nos soins |

## Contenus de démonstration

- **Noms, biographies, témoignages, mémoriaux** : entièrement **fictifs**, produits par `scripts/seed.ts` (combinaisons aléatoires de prénoms et de noms courants, phrases types, positions approximatives des centres-villes). Toute ressemblance avec une personne réelle serait fortuite. Aucun nom ni aucune image de martyr réel n'est utilisé.
- **Photographies de démonstration** (`public/demo/` : mémoriaux `monument-1` à `monument-8`, paysages `dawn`, `hero-stone`, `texture`, bande de mosaïque `mosaic`, scènes de drapeau `flag-crowd` et `flag-wall`, bougies `candles`) : images **générées** avec **Google Gemini 3 Pro Image (« Nano Banana Pro »)**. Ce sont des illustrations de remplissage : elles ne représentent **aucune personne réelle**, ni le lieu réel du martyre d'une personne réelle, ni un mémorial existant. Elles doivent être remplacées par les photographies réelles fournies par la fondation. `flag-crowd` sert de fond au poème liminaire (Abu al-Qasim al-Shabbi) de la page d'accueil, derrière un voile d'encre qui garantit le contraste du texte, avec une mention « illustration » visible sous le poème.
- **Enregistrements de démonstration** : le son est une suite de notes calculée par `scripts/seed-gallery.ts` ; la vidéo `public/demo/testimony-demo.mp4` est une bougie dessinée par programme avec la mention « enregistrement fictif ». Aucune voix, aucune personne, aucun élément tiers.
- **Chronologie** : jalons largement documentés, formulés de façon neutre et sans nom de personne, marqués comme contenu de démonstration à valider par la fondation.

## Assistance par intelligence artificielle

En toute transparence : un assistant de programmation par IA (**Claude**, d'Anthropic) a été utilisé pour écrire une partie du code et de la documentation de ce dépôt. **L'équipe doit le déclarer** au titre de la règle d'originalité du hackathon, et reste responsable de la relecture et de la compréhension de l'ensemble.

Cela ne concerne que le code et la documentation technique. Le contenu du registre — biographies et témoignages — ne doit jamais être généré automatiquement : il provient exclusivement de la Fondation Fidaa et des familles.

- Double authentification administrateur avec OTPAuth, intégration et tests assistés par OpenAI Codex.

- Traitement local des vidéos avec FFmpeg, FFprobe et libx264. Intégration et tests assistés par OpenAI Codex.

- Contrôles d’accessibilité automatisés avec Playwright et axe-core.
