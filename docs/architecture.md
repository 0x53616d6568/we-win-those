# Architecture

Document court, comme demandé par le cahier des charges. Il décrit ce que fait le code du dépôt.

## Vue d'ensemble

```mermaid
flowchart LR
  V[Visiteur / famille / personnel] -->|HTTPS 443| C[Caddy<br/>certificats, compression, limites de taille]
  C -->|HTTP interne| A[Application Next.js<br/>pages, API, actions serveur]
  A --> D[(PostgreSQL 17<br/>+ pg_trgm)]
  A --> U[(Volume des fichiers<br/>/data/uploads)]
  A --> K[ClamAV]
  V -.tuiles de carte.-> O[OpenStreetMap<br/>ou serveur de tuiles interne]
```

Cinq conteneurs, dont un worker vidéo, lancés par `docker compose up -d --build`. Seul Caddy est exposé. Il n'y a ni file de messages, ni cache externe, ni moteur de recherche séparé : moins de pièces à héberger, à surveiller et à auditer.

| Composant | Rôle |
|---|---|
| **Caddy** | HTTPS automatique, compression, limite de taille des requêtes (200 Mo pour le dépôt d'un témoignage, 25 Mo ailleurs), en-têtes de cache des fichiers statiques |
| **Application** (Next.js 16, React 19, Node.js 22) | pages publiques rendues côté serveur, back-office, API publique, traitement des formulaires |
| **PostgreSQL** | toutes les données, la recherche approchée (`pg_trgm`), le journal d'audit, les compteurs de limitation de débit |
| **Volume `uploads`** | photographies, documents, enregistrements envoyés par les familles et le personnel |

## Organisation du code

| Dossier | Contenu |
|---|---|
| `src/app/[locale]/` | pages publiques en `ar`, `fr`, `en` : accueil, registre (`martyrs`), dossier (`m/[id]`), carte, chronologie, mémoriaux, marche de la mémoire, bougie, témoigner, suivi, interroger Athar, statistiques, contribuer, protection des données, données ouvertes |
| `src/app/admin/` | back-office en arabe : connexion, tableau de bord, dossiers, mémoriaux et QR codes, chronologie, témoignages, bougies, notifications envoyées, comptes, journal d'audit, import |
| `src/app/api/v1/` | API publique en lecture seule et exports |
| `src/app/api/` | `health` (contrôle de santé), `suggest` (suggestions pendant la saisie), `testimonies` (dépôt d'un témoignage avec fichier) |
| `src/app/m/[id]`, `src/app/q/[code]` | lien permanent d'un dossier ; adresse courte imprimée dans le QR code d'un mémorial |
| `src/app/media/` | sert les fichiers envoyés, en vérifiant le statut de publication pour les fichiers de témoignages |
| `src/lib/` | logique métier : `names.ts` et `data.ts` (recherche), `auth.ts`, `perms.ts`, `audit.ts`, `uploads.ts`, `rate.ts`, `importer.ts`, `api.ts`, `openapi.ts` |
| `src/db/schema.ts` | schéma de la base (source unique des migrations) |
| `src/proxy.ts` | redirige une adresse sans langue vers `/ar`, `/fr` ou `/en` (cookie, puis langue du navigateur, arabe par défaut) |

## Parcours d'une requête

1. Caddy termine HTTPS et transmet à l'application, en fixant lui-même l'en-tête `X-Forwarded-For`.
2. `src/proxy.ts` ajoute la langue aux adresses publiques qui n'en ont pas. Le back-office, l'API, les fichiers et les liens permanents ne passent pas par lui.
3. La page (composant serveur) lit la base par les fonctions de `src/lib/data.ts`, qui ne renvoient que des contenus publiés.
4. Les écritures passent par des actions serveur ou par des routes. Chacune commence par vérifier la session et la permission (`requireUser`), valide ses entrées, écrit, puis ajoute une ligne au journal d'audit.
5. `next.config.ts` ajoute les en-têtes de sécurité à toutes les réponses.

## Modèle de données

```mermaid
erDiagram
  regions ||--o{ martyrs : "region_id"
  regions ||--o{ monuments : "region_id"
  regions ||--o{ events : "region_id"
  martyrs ||--o{ media : "martyr_id"
  martyrs ||--o{ testimonies : "martyr_id"
  martyrs ||--o{ candles : "martyr_id"
  martyrs ||--o{ monument_martyrs : "martyr_id"
  monuments ||--o{ monument_martyrs : "monument_id"
  users ||--o{ sessions : "user_id"

  regions {
    serial id PK
    text code UK
    text name_ar
    text name_fr
    text name_en
    double lat
    double lng
  }
  martyrs {
    serial id PK
    text public_id UK
    text first_name_ar
    text last_name_ar
    text first_name_fr
    text last_name_fr
    text father_name_ar
    text father_name_fr
    int official_number
    text marital_status
    date birth_date
    text birth_place_ar
    text birth_place_fr
    date death_date
    text death_place_ar
    text death_place_fr
    double death_lat
    double death_lng
    int region_id FK
    text bio_ar
    text bio_fr
    text bio_en
    record_status status
    boolean is_demo
    text search_key
    text search_key_compact
    text search_text
    text record_hash
    timestamptz created_at
    timestamptz updated_at
  }
  media {
    serial id PK
    int martyr_id FK
    text kind
    text path
    text caption_ar
    int sort
    timestamptz created_at
  }
  monuments {
    serial id PK
    text slug UK
    text qr_code UK
    text name_ar
    text name_fr
    text name_en
    text story_ar
    text story_fr
    text story_en
    text address_ar
    int region_id FK
    double lat
    double lng
    text photo
    record_status status
    boolean is_demo
    timestamptz created_at
    timestamptz updated_at
  }
  monument_martyrs {
    int monument_id PK
    int martyr_id PK
  }
  testimonies {
    serial id PK
    text tracking_code UK
    int martyr_id FK
    text martyr_name_hint
    text author_name
    text relation
    text contact
    testimony_kind kind
    text title
    text body
    text file_path
    text file_mime
    consent_scope consent_scope
    timestamptz consent_at
    text consent_version
    timestamptz consent_withdrawn_at
    testimony_status status
    text review_note
    int reviewed_by
    timestamptz reviewed_at
    boolean is_demo
    timestamptz created_at
  }
  events {
    serial id PK
    date date
    text title_ar
    text title_fr
    text title_en
    text body_ar
    text body_fr
    text body_en
    int region_id FK
    boolean is_demo
  }
  candles {
    serial id PK
    int martyr_id FK
    text name
    text message
    candle_status status
    text ip_hash
    timestamptz created_at
  }
  users {
    serial id PK
    text email UK
    text name
    text password_hash
    user_role role
    boolean active
    timestamptz created_at
    timestamptz last_login_at
  }
  sessions {
    text id PK
    int user_id FK
    timestamptz expires_at
    timestamptz created_at
  }
  login_attempts {
    serial id PK
    text email
    text ip_hash
    boolean success
    timestamptz at
  }
  audit_log {
    serial id PK
    timestamptz at
    int actor_id
    text actor_email
    text action
    text entity
    text entity_id
    text summary
    jsonb details
    text ip_hash
    text prev_hash
    text hash UK
  }
  notifications {
    serial id PK
    text role
    text recipient
    text kind
    text message
    text link
    timestamptz read_at
    timestamptz created_at
  }
  rate_hits {
    serial id PK
    text bucket
    timestamptz at
  }
```

Types énumérés : `record_status` (draft, published), `testimony_status` (proposed, in_review, published, rejected), `testimony_kind` (text, photo, audio, video, document), `consent_scope` (public, researchers, archive), `candle_status` (pending, approved, rejected), `user_role` (admin, editor, reviewer).

Points à retenir :

- `public_id` est l'identifiant permanent d'un dossier ; le lien `/m/{public_id}` ne change jamais, quelle que soit la langue ou la refonte du site.
- Les champs de contenu existent en arabe, français et anglais. L'arabe fait foi : une traduction absente retombe sur l'arabe, jamais sur une traduction automatique.
- `is_demo` marque chaque ligne fictive, pour pouvoir les retirer d'un coup.
- `contact` (témoignages) et `ip_hash` ne sortent jamais par une page publique ni par l'API.

## Recherche des noms

Le même nom s'écrit محمّد بن صالح, Mohamed Ben Salah, Mhamed Bensalah… La recherche ramène toutes ces graphies à une même clé.

```mermaid
flowchart LR
  Q[Saisie : « mhamed bensalah »] --> N[Normalisation<br/>src/lib/names.ts]
  N --> K["Clé de consonnes<br/>« mhmd bnslh »"]
  K --> S[Comparaison en base<br/>pg_trgm]
  S --> R[Résultats classés par score]
```

1. **À l'enregistrement** d'un dossier, `buildSearchColumns` calcule trois colonnes : la clé de consonnes (`mhmd bn slh`), la même sans espaces (`mhmdbnslh`), et le texte normalisé dans les deux écritures.
2. **Règles de normalisation** : suppression des voyelles brèves (tachkil) et de l'allongement, unification des hamzas, du ة et du ى ; article `ال` / `El` / `Al` ignoré ; `بن` / `Ben` / `Bin` / `Ibn` identiques ; digrammes du français tunisien (`ch`↔ش, `kh`↔خ, `gh`↔غ, `ou`↔و, `dh`, `th`) ; lettres doublées réduites ; voyelles retirées.
3. **À la recherche**, la saisie subit le même traitement, puis PostgreSQL calcule un score : correspondance exacte du texte, présence de la clé, similarité par trigrammes de la clé avec et sans espaces. Les trigrammes absorbent les fautes de frappe et les cas que les règles ne couvrent pas. Seuls les scores suffisants sont retenus, puis triés.
4. Les filtres (gouvernorat, période, lieu) se combinent avec le nom ; résultats paginés et triables.

Aucun apprentissage automatique ni service externe : des règles lisibles et testées (`tests/names.test.ts`, `tests/search.test.ts`). Quatre écarts connus des règles sont consignés dans les tests (par exemple ق écrit `g` : القاسمي / Gasmi) ; la similarité les rattrape le plus souvent.

## Circuit d'un témoignage

```mermaid
stateDiagram-v2
  [*] --> proposed : dépôt par la famille<br/>consentement explicite, code de suivi
  proposed --> in_review : un relecteur le prend en charge
  in_review --> published : validé
  in_review --> rejected : refusé (motif consigné)
  proposed --> rejected : refusé
  published --> in_review : dépublié pour correction
  rejected --> in_review : réexamen
  published --> [*]
```

- La famille choisit la portée de son consentement : affichage **public**, **chercheurs** seulement, ou **archive** seulement. Seule la portée « public » apparaît sur le site et dans l'API.
- Chaque changement d'état est fait par un compte ayant la permission de relecture, consigné dans le journal d'audit, et notifié : au personnel dans le back-office, à la famille par une entrée de la boîte d'envoi (voir « Limites » dans [security.md](security.md)).
- La famille suit l'état avec son code, et peut **retirer son consentement** : le témoignage et son fichier disparaissent aussitôt des pages publiques, de l'API et de `/media`.
- Le fichier d'un témoignage n'est servi au public que si le témoignage est publié, de portée publique et non retiré ; sinon il faut une session du personnel.

## Journal d'audit

Chaque connexion (réussie, échouée, bloquée), chaque création, modification, publication, suppression, relecture, import et changement de compte ajoute une ligne à `audit_log`.

```
hash(n) = SHA-256( hash(n-1), date, auteur, action, objet, identifiant, résumé, détails )
```

Chaque ligne contient l'empreinte de la précédente : modifier ou supprimer une ligne ancienne casse la chaîne à cet endroit. `verifyChain()` reparcourt le journal et signale la première ligne incohérente ; le back-office affiche le résultat. L'écriture est sérialisée par un verrou PostgreSQL, de sorte que des actions simultanées restent dans une seule chaîne.

Limite : la chaîne prouve l'absence de modification **partielle**. Une personne ayant tous les droits sur la base pourrait la recalculer entièrement ; pour s'en prémunir, conserver régulièrement la dernière empreinte hors du serveur (voir [deployment.md](deployment.md)).

## Hors connexion

Un service worker (`public/sw.js`) met en cache l'enveloppe du site et les pages déjà consultées. Un visiteur sur le terrain peut donc rouvrir les pages des mémoriaux qu'il a chargées avant de perdre le réseau ; une page hors connexion s'affiche pour le reste.
