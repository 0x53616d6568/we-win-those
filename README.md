# أثر — Athar

**السجل الرقمي لذاكرة الثورة · Registre numérique de la mémoire de la révolution**

> «لكلّ نورٍ هنا اسم… ولكلّ شهيدٍ أثر»

<div dir="rtl">

**ملخّص.** «أثر» منصّة وطنية لحفظ ذاكرة شهداء الثورة لفائدة مؤسسة فداء: ملف توثيقي لكل شهيد، محرّك بحث يفهم اختلاف كتابة الأسماء بين العربية والفرنسية، خريطة تفاعلية، نصب تذكارية برموز QR، فضاء لجمع شهادات العائلات بموافقتها الصريحة ومراجعتها قبل النشر، وفضاء إدارة بصلاحيات متعدّدة وسجلّ تدقيق يكشف كل تعديل أو حذف جزئي. ويرافقه تطبيق للهاتف يضمّ فضاءً خاصًّا بالعائلات. الواجهة بثلاث لغات (العربية، الفرنسية، الإنجليزية). تُثبَّت المنظومة كاملة بأمر واحد عبر Docker. **كل البيانات المرفقة وهميّة لأغراض العرض.**

</div>

---

[Rapport complet (PDF)](docs/rapport/rapport-athar.pdf) · [Résumé technique](docs/rapport-technique.md) · [Déploiement](docs/deployment.md) · [Sécurité](docs/security.md) · [Pare-feu web](docs/waf.md) · [Courriel](docs/mailpit.md)

## Parcours de démonstration

1. Rechercher un nom en arabe ou en français et retrouver le dossier sur la carte.
2. Déposer un témoignage fictif avec consentement et conserver le code de suivi.
3. Ouvrir le back-office, configurer le second facteur TOTP et examiner le témoignage.
4. Contrôler le statut avec le code et consulter le journal d’audit.

## Ce que fait Athar

| Pour | Fonctions |
|---|---|
| **Visiteurs et chercheurs** (sans compte) | Registre et recherche avancée, dossier de chaque martyr avec lien permanent, mur des martyrs en 3D, carte interactive, chronologie des 29 jours, mémoriaux, « marche de la mémoire » sur le terrain, bougie du souvenir, statistiques, données ouvertes et API |
| **Familles** | Dépôt d'un témoignage (texte, photo, document, audio, vidéo) avec consentement explicite, code de suivi, retrait du consentement. Espace privé dans l'application mobile : famille, souvenirs et discussion |
| **Fondation Fidaa** (back-office) | Gestion des dossiers, des mémoriaux et de leurs QR codes, file de relecture des témoignages, modération des bougies, comptes et rôles, comptes des familles, centre de sécurité, journal d'audit, import des données réelles |

Trois langues (arabe par défaut, français, anglais), écriture de droite à gauche complète, application installable (PWA) utilisable hors connexion pour les pages déjà consultées.

### Les trois composants

| Composant | Où | Rôle |
|---|---|---|
| **Site et API** | ce dépôt | registre public, administration, API ouverte |
| **Application mobile** (Expo, React Native) | dépôt [AtharPhoneApp](https://github.com/0x53616d6568/AtharPhoneApp) | registre sur téléphone, lecture des QR codes, marche de la mémoire, témoignages, espace des familles |
| **Service des familles** (Fastify) | dossier `family-service/` du dépôt AtharPhoneApp | comptes et contenus privés des familles, avec sa propre base PostgreSQL |

L'application lit les dossiers par l'API de ce site : il n'existe qu'un seul registre. Le service des familles est facultatif ; le site fonctionne sans lui.

Identité visuelle : papier ivoire (`#f2eee4`, panneaux `#fbf8f1`), encre `#252822`, rouge profond `#C8102E` comme seul accent fort, or `#b58a61` en ornement — le même langage que l'application mobile (convergence mesurée dans [docs/design-elevation-plan.md](docs/design-elevation-plan.md)) : les couleurs du drapeau tunisien, employées avec retenue.

> **Données de démonstration.** Tous les noms, biographies et témoignages fournis sont **fictifs** et marqués comme tels (`is_demo = true`, bandeau discret d'une ligne sur chaque page). Aucun contenu des biographies et témoignages réels ne doit être généré automatiquement : il provient de la Fondation Fidaa ou des familles.

## Installation en une commande

Prérequis : Docker et Docker Compose. Copier le modèle une seule fois. Avant le démarrage, remplacer les mots de passe et générer séparément `APP_SECRET`, `CONTACT_ENCRYPTION_KEY`, `ATHAR_WEB_PASSWORD` et `ATHAR_VIDEO_PASSWORD` avec `openssl rand -hex 32` (quatre valeurs différentes). Utiliser un mot de passe PostgreSQL compatible avec une URL. Conserver les clés hors du dépôt. Sans la clé de chiffrement, les coordonnées sauvegardées sont illisibles.

```bash
cp .env.example .env      # puis remplacer toutes les valeurs CHANGE_ME
docker compose up -d --build
```

Le premier démarrage applique les migrations, crée les rôles PostgreSQL restreints et le compte administrateur et, si `DEMO_MODE=true`, charge le jeu de données fictif. Le site répond ensuite sur **https://localhost** (certificat local : le navigateur affiche un avertissement, c'est attendu) ou sur le domaine indiqué dans `SITE_DOMAIN`.

- Site public : `https://localhost/`
- Back-office : `https://localhost/admin`
- API : `https://localhost/api/v1/openapi.json`

Le pare-feu web démarre en mode détection : il signale les requêtes suspectes sans les bloquer. Voir [docs/waf.md](docs/waf.md) pour activer le blocage après recette.

### Service des familles (facultatif)

Cloner AtharPhoneApp à côté de ce dépôt (ou indiquer le chemin de `family-service` dans `ATHAR_FAMILY_DIR`), puis ajouter à `.env` trois valeurs distinctes produites par `openssl rand -hex 32` : `FAMILY_DB_PASSWORD`, `FAMILY_AUTH_KEY` et `FAMILY_STAFF_KEY`.

```bash
docker compose -f docker-compose.yml -f docker-compose.family.yml up -d --build
```

Les administrateurs et les éditeurs importent ensuite les créateurs de familles dans `/admin/family/accounts`. Les familles utilisent uniquement l'application mobile.

### Comptes de démonstration

| Rôle | Adresse | Mot de passe |
|---|---|---|
| Administrateur | `admin@athar.tn` (ou `SEED_ADMIN_EMAIL`) | la valeur de `SEED_ADMIN_PASSWORD` dans `.env` |
| Éditeur des dossiers | `editor@athar.tn` | la même (mode démonstration uniquement) |
| Relecteur des témoignages | `reviewer@athar.tn` | la même (mode démonstration uniquement) |

Les comptes administrateur et éditeur doivent activer un second facteur (TOTP) à la première connexion : prévoir une application d'authentification.

Aucun mot de passe n'est écrit dans le code : ils viennent tous de `.env`.

## Passer des données fictives aux données réelles

```bash
docker compose exec app npm run db:clear-demo            # montre ce qui serait supprimé
docker compose exec app npm run db:clear-demo -- --yes   # supprime les lignes fictives
# import CSV / JSON : d'abord un essai à blanc, puis l'import réel
docker compose cp martyrs.csv app:/tmp/martyrs.csv
docker compose exec app npm run import -- --kind martyrs --file /tmp/martyrs.csv --dry-run
docker compose exec app npm run import -- --kind martyrs --file /tmp/martyrs.csv
```

Puis mettre `DEMO_MODE=false` dans `.env` et relancer (`docker compose up -d`). Le format des fichiers, l'essai à blanc et l'écran d'import du back-office sont décrits dans **[docs/data-import.md](docs/data-import.md)**.

## Développement

Prérequis : Node.js 22 (20.9 au minimum) avec **npm 11** (`package-lock.json` est écrit par npm 11 ; `npm install -g npm@11` si besoin) et Docker pour la base de données.

```bash
npm ci
export CONTACT_ENCRYPTION_KEY="$(openssl rand -hex 32)"  # nouvelle base uniquement, conserver cette clé
export APP_SECRET="$(openssl rand -hex 32)"
docker compose -f docker-compose.dev.yml up -d     # PostgreSQL sur le port 5439
npm run db:migrate
SEED_ADMIN_PASSWORD='un-mot-de-passe-long' npm run db:seed -- --demo
npm run db:gallery
npm run dev                                        # http://localhost:3000
```

| Commande | Rôle |
|---|---|
| `npm run dev` / `build` / `start` | serveur de développement, construction, production |
| `npm run typecheck` / `lint` | vérification TypeScript, analyse du code |
| `npm test` | tests automatisés (voir ci-dessous) |
| `npm run test:a11y` | contrôles d'accessibilité dans le navigateur, l'application étant lancée |
| `npm run db:generate` | génère une migration SQL à partir de `src/db/schema.ts` |
| `npm run db:migrate` | applique les migrations du dossier `drizzle/` |
| `npm run db:seed [-- --demo]` | gouvernorats et compte administrateur ; `--demo` ajoute les données fictives |
| `npm run db:clear-demo [-- --yes]` | retire les données fictives |
| `npm run db:gallery` | ajoute la galerie et deux enregistrements fictifs (automatique avec Docker si `DEMO_MODE=true`) |
| `npm run db:purge [-- --yes]` | efface les données dont la durée de conservation est dépassée |
| `npm run db:reindex` | recalcule les colonnes de recherche après une modification des règles de noms |
| `npm run import -- …` | importe les données réelles (CSV ou JSON) |
| `npm run video:worker` | convertit les vidéos reçues (FFmpeg requis ; lancé automatiquement par Docker) |
| `npm run mail:worker` | envoie les courriels vers Mailpit en développement (voir [docs/mailpit.md](docs/mailpit.md)) |

### Tests

```bash
npm test
```

Les tests couvrent les parcours critiques demandés par le cahier des charges — **recherche, connexion, permissions** — ainsi que l'intégrité du journal d'audit, la validation des fichiers envoyés, l'antivirus, le chiffrement des contacts, la politique de contenu, l'import et l'API publique. Ils créent leur propre base `athar_test` à côté de la base de travail (qu'ils ne touchent jamais) et y chargent quelques dossiers fictifs. Si PostgreSQL est injoignable, les suites qui en dépendent sont ignorées et les autres s'exécutent.

L'intégration continue (`.github/workflows/ci.yml`) enchaîne : contrôle des fichiers Compose, vérification des types, migrations, données fictives, tests, construction des images et test du pare-feu.

## Structure du projet

```
src/
  app/
    [locale]/        pages publiques (ar, fr, en)
    admin/           back-office (connexion, dossiers, relecture, comptes, familles, sécurité, journal, import)
    api/v1/          API publique en lecture seule + exports
    api/…            santé, suggestions, dépôt et suivi des témoignages, bougies, noms du mur
    m/, q/           liens permanents des dossiers et adresses courtes des QR codes
    media/           fichiers envoyés, servis selon leur statut de publication
  components/        composants partagés
  db/                schéma (Drizzle) et connexion PostgreSQL
  lib/               recherche et règles de noms, authentification, rôles, audit, fichiers, import, API
  proxy.ts           choix de la langue et politique de sécurité du contenu
drizzle/             migrations SQL
docker/              images Caddy (pare-feu) et ClamAV, route du service des familles
public/wall/         mur des martyrs en 3D
scripts/             migration, données, import, purge, workers vidéo et courriel, sauvegarde, restauration
tests/               tests automatisés
docs/                documentation
Dockerfile · docker-compose.yml · docker-compose.family.yml · Caddyfile · .env.example
```

## Documentation

| Document | Contenu |
|---|---|
| [docs/user-guide.md](docs/user-guide.md) | دليل المستخدم — visiteurs, familles, personnel de la fondation |
| [docs/architecture.md](docs/architecture.md) | composants, modèle de données, recherche, circuit des témoignages, journal d'audit |
| [docs/tech-choices.md](docs/tech-choices.md) | justification des choix techniques et déroulé du développement |
| [docs/api.md](docs/api.md) | API publique et exports |
| [docs/security.md](docs/security.md) | mesures de sécurité, point par point (OWASP Top 10), et limites connues |
| [docs/data-protection.md](docs/data-protection.md) | protection des données personnelles (loi organique n° 2004-63) |
| [docs/deployment.md](docs/deployment.md) | mise en production, HTTPS, sauvegardes, mises à jour |
| [docs/data-import.md](docs/data-import.md) | import des données réelles et modèle de fiche fictif |
| [docs/waf.md](docs/waf.md) | pare-feu web : détection, blocage et vérification |
| [docs/mailpit.md](docs/mailpit.md) | courriels de test et envoi réel |
| [docs/accessibility.md](docs/accessibility.md) · [docs/performance.md](docs/performance.md) | contrôles d'accessibilité et mesures de performance |
| [docs/vercel.md](docs/vercel.md) | hébergement sur Vercel et ses limites |
| [docs/design-elevation-plan.md](docs/design-elevation-plan.md) | convergence du site web vers le langage de l'application mobile : tokens, bougie animée, critères mesurés (§12) |
| [docs/audit-hackathon.md](docs/audit-hackathon.md) · [docs/audit-jury-severe.md](docs/audit-jury-severe.md) | audits du 15 décembre 2026 (à `59fbcf0`, avec mise à jour de statut à `2190163`) |
| [docs/presentation.md](docs/presentation.md) | déroulé de la soutenance (slides et notes du présentateur) |
| [docs/rapport/rapport-athar.tex](docs/rapport/rapport-athar.tex) | rapport complet en LaTeX : conception UML, architecture, sécurité, couverture du cahier des charges |
| [CREDITS.md](CREDITS.md) | bibliothèques, polices, données et outils utilisés, avec leurs licences |

## État du projet

Les exigences fonctionnelles du cahier des charges sont couvertes. Restent à faire avant une mise en production :

- mettre à jour la démonstration en ligne (https://athar-demo-chi.vercel.app), qui affiche une version antérieure à ce dépôt ;
- activer le blocage du pare-feu après recette, et faire réaliser un test d'intrusion ;
- configurer l'envoi des messages aux familles ;
- vérifier l'accessibilité avec un lecteur d'écran et de vrais utilisateurs ;
- importer les données officielles. Sans coordonnées, un dossier n'apparaît pas sur la carte.

Un témoignage accepte un seul fichier. Après un retrait de consentement, le contenu disparaît aussitôt du site, mais le personnel doit encore effacer le fichier du serveur.

## Droits

Conformément au cahier des charges, les droits d'exploitation de la solution reviennent à la Fondation Fidaa. Les composants tiers restent soumis à leurs licences respectives, toutes libres (voir [CREDITS.md](CREDITS.md)).
