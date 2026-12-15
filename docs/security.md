# Sécurité

Ce document relie chaque risque du **OWASP Top 10 (2021)** à ce que le code fait réellement, fichier par fichier, puis liste honnêtement ce qui n'est **pas** couvert. Il sert de point de départ à un audit (par exemple de l'ANCS, voir [deployment.md](deployment.md)).

## Vue d'ensemble

| Couche | Mesure | Où |
|---|---|---|
| Réseau | Seul Caddy est publié (80/443). PostgreSQL, l'application et ClamAV sont sur le réseau interne Docker | `docker-compose.yml` |
| Transport | HTTPS automatique (Let's Encrypt, ou autorité locale pour `localhost`), HSTS 2 ans | `Caddyfile`, `next.config.ts` |
| En-têtes | CSP, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `X-Powered-By` et `Server` retirés | `next.config.ts`, `Caddyfile` |
| Taille des requêtes | 200 Mo sur `/api/testimonies`, 25 Mo ailleurs (Caddy) ; 20 Mo pour les actions serveur (Next.js) | `Caddyfile`, `next.config.ts` |
| Conteneur | Utilisateur non root `athar`, volume des fichiers détenu par lui | `Dockerfile` |
| Secrets | Aucun secret dans le dépôt ; `.env` ignoré par Git et par Docker ; démarrage refusé hors démonstration si `.env` contient encore `CHANGE_ME` ; `APP_SECRET` obligatoire en production | `.env.example`, `scripts/entrypoint.sh`, `src/lib/crypto.ts` |

## OWASP Top 10, point par point

### A01 — Contrôle d'accès défaillant

- **Matrice RBAC unique** (`src/lib/perms.ts`) : trois rôles (`admin`, `editor`, `reviewer`), sept permissions. Elle est testée cellule par cellule (`tests/perms.test.ts`).
- **Chaque page et chaque action serveur du back-office commence par `requireUser(permission)`** (`src/lib/auth.ts`) : sans session, redirection vers la connexion ; sans la permission, redirection vers le tableau de bord avec `denied=1`. Une action serveur est un point d'entrée HTTP à part entière : le contrôle y est refait, il ne repose jamais sur le masquage d'un bouton.
- **Contenus non publiés invisibles** : toutes les requêtes publiques de `src/lib/data.ts` filtrent `status = 'published'` ; les témoignages exigent en plus la portée « public » et l'absence de retrait. Testé (`tests/search.test.ts`, `tests/api.test.ts`).
- **Fichiers des témoignages** (`src/app/media/[...path]/route.ts`) : servis au public seulement si le témoignage est publié, public et non retiré ; sinon une session du personnel est exigée, et le visiteur reçoit `404` (jamais `403`, pour ne pas révéler l'existence du fichier).
- **Garde-fous sur les comptes** : un administrateur ne peut ni se rétrograder ni se désactiver lui-même ; il reste toujours au moins un administrateur actif ; changer le rôle ou désactiver un compte supprime ses sessions (`src/app/admin/actions/system.ts`).
- **Retrait du consentement** par la famille : code de suivi **et** contact donné au dépôt (`src/app/actions/testimony.ts`).
- **API publique** en lecture seule, CORS limité à `GET`/`OPTIONS`.

### A02 — Défaillances cryptographiques

- Mots de passe : **scrypt** avec sel aléatoire de 16 octets, comparaison en temps constant (`timingSafeEqual`) — `src/lib/crypto.ts`.
- Sessions : jeton aléatoire de 256 bits dans le cookie ; seule son empreinte SHA-256 est stockée (une fuite de la table `sessions` ne permet pas d'usurper une session). Cookie `HttpOnly`, `SameSite=Lax`, `Secure` en production, durée 8 heures.
- Adresses IP **jamais stockées en clair** : empreinte HMAC-like `sha256(APP_SECRET | ip)` tronquée, utilisée pour la limitation de débit et le journal.
- HTTPS partout, HSTS ; codes de suivi et noms de fichiers tirés de `crypto.randomBytes`.

### A03 — Injection

- **SQL** : toutes les requêtes passent par Drizzle ORM ou par le gabarit `sql\`…\`` de Drizzle, qui paramètre les valeurs. Aucune concaténation de saisie utilisateur dans du SQL.
- **XSS** : React échappe tout le texte rendu. Les deux seuls `dangerouslySetInnerHTML` sont le JSON-LD d'un dossier (avec `<` échappé en `<`) et le SVG d'un QR code produit par la bibliothèque `qrcode` côté serveur.
- **Validation des entrées** par schémas **zod** dans chaque action serveur et route qui écrit (connexion, dossiers, mémoriaux, comptes, relecture, dépôt de témoignage) ; caractères de contrôle retirés des textes (`src/lib/moderation.ts`).
- **Injection de formules** dans les exports CSV : toute cellule commençant par `=`, `+`, `-`, `@`, tabulation ou retour chariot est préfixée par `'` (`src/lib/csv.ts`, `src/lib/api.ts`).
- **Traversée de chemin** : `resolveUpload` n'accepte qu'un motif strict et vérifie que le chemin final reste sous `UPLOAD_DIR` (testé).

### A04 — Conception non sécurisée

- **Aucune publication automatique** : un témoignage arrive à l'état `proposed` ; seul un relecteur peut le publier, et la publication est refusée sans consentement enregistré, après un retrait, ou sans dossier lié. Les transitions d'état sont une machine à états explicite ; deux relecteurs simultanés ne peuvent pas appliquer deux transitions (condition sur l'état dans le `WHERE`).
- **Messages de bougie** toujours modérés par une personne ; le filtre automatique ne fait que signaler (liens, téléphones, insultes…).
- **Minimisation par défaut** : l'export en masse ne contient pas les noms (`OPEN_DATA_INCLUDE_NAMES=false`), les statistiques masquent les tranches d'âge de moins de 3 personnes (k-anonymat), les coordonnées exportées sont arrondies à ~1 km.
- **Limitation de débit** stockée dans PostgreSQL (`src/lib/rate.ts`) : API 120 req/min par client, dépôt de témoignage 5 par jour, suivi 20 par heure, bougie 1 par navigateur et par destinataire sur 12 h et 20 par IP sur 24 h, « Interroger Athar » 30 par minute. Champ « pot de miel » contre les robots sur le formulaire de témoignage.

### A05 — Mauvaise configuration de sécurité

- En-têtes de sécurité appliqués à **toutes** les réponses (`next.config.ts`) ; CSP sans aucune origine de script tierce ; `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`.
- Base de données non exposée ; image Docker sans outils de compilation au runtime en dehors de Node ; utilisateur non root.
- Erreurs de l'API renvoyées sous une forme neutre (`server_error`) sans pile d'appel ; le détail ne va que dans les journaux du conteneur.
- Valeurs par défaut sûres : cookie `Secure` sauf désactivation explicite (`COOKIE_SECURE=false`), mode démonstration à désactiver en production.

### A06 — Composants vulnérables et obsolètes

- Dépendances peu nombreuses, toutes open source et maintenues (voir [CREDITS.md](../CREDITS.md)), versions figées par `package-lock.json`, installées par `npm ci` dans l'image.
- Aucun script ni feuille de style chargé depuis un CDN : tout est servi par le site.
- **À faire par l'exploitant** : `npm audit` et reconstruction de l'image à chaque mise à jour de sécurité (voir [deployment.md](deployment.md)) ; activer Dependabot ou équivalent sur le dépôt.

### A07 — Identification et authentification

- **Verrouillage** sur une fenêtre glissante de 15 minutes. Cinq échecs par compte ou vingt par adresse IP bloquent les tentatives suivantes, y compris une validation TOTP déjà commencée. Le mot de passe et le second facteur partagent ces compteurs. Les refus pendant le blocage ne prolongent pas la fenêtre. Les transactions PostgreSQL sérialisent les vérifications par source et compte. Les alertes sont limitées à une par compte et une par source sur 15 minutes.
- **Origine des connexions**. Le conteneur Caddy remplace X-Athar-Client-IP par l’adresse du pair réseau. TRUST_CADDY=true est réservé à l’application inaccessible directement depuis Internet. En accès local direct, toutes les connexions partagent un compteur. Si un autre proxy précède Caddy, vérifier la propagation de l’adresse avant mise en service. Les utilisateurs derrière un même réseau peuvent partager le seuil.
- Message d'erreur identique pour un compte inexistant, un mauvais mot de passe ou un compte désactivé.
- Compte désactivé : connexion refusée et sessions existantes invalidées.
- Politique de mot de passe à la création d'un compte par le back-office : 12 caractères au moins, trois classes de caractères sur quatre, refus des mots de passe contenant le nom du compte, « athar », « password » ou des suites évidentes. (Le mot de passe initial `SEED_ADMIN_PASSWORD` n'est contrôlé que sur sa longueur, 10 caractères : le changer après la première connexion.)
- Sessions expirées purgées à chaque connexion ; déconnexion qui supprime la session côté serveur.

### A08 — Intégrité des logiciels et des données

- **Journal d'audit chaîné** (`src/lib/audit.ts`) : chaque ligne contient l'empreinte SHA-256 de la précédente ; `verifyChain()` détecte toute modification ou suppression (testé, y compris une falsification réelle en base). Écritures sérialisées par un verrou consultatif PostgreSQL.
- **Empreinte de chaque dossier** (`record_hash`) publiée dans l'API : un chercheur peut vérifier qu'un texte cité n'a pas changé.
- Fichiers envoyés : type **détecté par les octets magiques** (`file-type`), liste blanche, jamais d'après le nom ou le type déclaré ; images ré-encodées en WebP par `sharp` (ce qui neutralise les charges cachées dans les métadonnées) ; nom d'origine abandonné au profit d'un nom aléatoire.
- Image Docker construite depuis le dépôt avec dépendances verrouillées.

### A09 — Journalisation et surveillance

- Le journal d'audit couvre connexions, créations, modifications (avec avant/après), publications, suppressions, relectures, modération, import, gestion des comptes, effacement des données de démonstration.
- L'état d'intégrité de la chaîne est affiché dans le back-office.
- Contrôle de santé `/api/health` utilisé par Docker (`HEALTHCHECK`).
- Les seuils de connexion déclenchent une notification réservée aux administrateurs avec un lien vers le journal. En développement, Mailpit reçoit une copie si MAILPIT_ENABLED=true et si le worker fonctionne. Aucun courriel externe ni envoi SIEM.

### A10 — Falsification de requêtes côté serveur (SSRF)

- L'application ne télécharge **aucune** adresse fournie par un utilisateur. Les seules connexions sortantes sont PostgreSQL et ClamAV, toutes deux fixées par la configuration.
- Les tuiles de carte sont chargées par le navigateur, pas par le serveur.

### Falsification de requête intersites (CSRF)

- Actions serveur Next.js : vérification intégrée de l'en-tête `Origin` par rapport à l'hôte ; cookie `SameSite=Lax`.
- Routes JSON publiques (`/api/candles`, `/api/testimonies/status`) : une origine différente de `SITE_URL` (ou, sans cette variable, de l'hôte appelé) est refusée.
- Route de dépôt de témoignage (`/api/testimonies`) : refus si `Origin` absent ou différent de l'hôte (`sameOrigin`).

## Tests automatisés liés à la sécurité

`npm test` (vitest) exécute, sur une base de test isolée :

| Fichier | Vérifie |
|---|---|
| `tests/auth.test.ts` | mauvais mot de passe refusé et journalisé, verrouillage à la 6e tentative, session et cookie créés, compte désactivé refusé, redirection sans permission |
| `tests/perms.test.ts` | matrice RBAC complète |
| `tests/audit.test.ts` | chaîne valide, falsification détectée, chaîne rétablie |
| `tests/uploads.test.ts` | script renommé `.jpg` refusé, fichier trop gros refusé, PNG ré-encodé en WebP sans EXIF, traversée refusée |
| `tests/api.test.ts` | aucune clé interdite (`contact`, `ip`, nom du témoin…) dans aucune réponse, brouillons invisibles, 404 sur identifiant inconnu |
| `tests/search.test.ts` | brouillons jamais renvoyés |

## Limites connues (à traiter avant ou après la mise en production)

| Limite | Conséquence | Piste |
|---|---|---|
| Attributs de style | React et Leaflet utilisent des positions calculées | Seuls les attributs de style conservent unsafe-inline en production |
| Envoi de courriels / SMS non branché | les messages aux familles restent dans la « boîte d'envoi » du back-office ; le personnel les transmet | brancher le fournisseur retenu dans `src/lib/notify.ts` |
| Disponibilité antivirus | En cas de panne, aucun fichier ne peut être enregistré | Surveiller ClamAV, FreshClam et les erreurs 503 |
| Le journal chaîné ne résiste pas à un administrateur de la base qui recalcule toute la chaîne | falsification complète possible par quelqu'un qui a déjà tous les droits | copier régulièrement la dernière empreinte hors du serveur (voir [deployment.md](deployment.md)) |
| Limitation de débit par IP derrière Caddy uniquement | sans Caddy devant, `X-Forwarded-For` pourrait être forgé | ne jamais publier le port 3000 de l'application |
| Pas de test d'intrusion réalisé | — | audit externe avant ouverture au public |

## Double authentification des administrateurs et des éditeurs

Les comptes `admin` et `editor` utilisent un second facteur : ils peuvent créer ou gérer des comptes. À la mise en service, les éditeurs déjà connectés doivent se reconnecter et inscrire leur appareil. Le rôle `reviewer` n'est pas concerné.

Avant le déploiement, définir un APP_SECRET aléatoire (openssl rand -hex 32), le sauvegarder séparément et appliquer npm run db:migrate. Conserver la même clé sur chaque instance. La perte ou la rotation de cette clé rend les secrets TOTP existants illisibles. Toute session administrateur antérieure à cette migration exige une nouvelle connexion.

Organiser la première connexion avec chaque administrateur et éditeur avant ouverture publique. La personne qui possède le mot de passe initial peut inscrire le premier appareil. Après saisie du mot de passe, scanner le QR dans une application de double authentification, conserver les huit codes de secours hors ligne puis saisir les six chiffres affichés. Le défi expire après cinq minutes. Chaque code de secours remplace le second facteur une seule fois. En cas de perte du téléphone, contacter l’exploitant pour réinscription avant épuisement des codes. Aucune réinitialisation en libre-service.

Les secrets sont chiffrés en AES-256-GCM. Une fois l’inscription terminée, seuls les condensats des codes de secours sont conservés. Les échecs partagent le seuil de cinq tentatives sur quinze minutes avec le mot de passe. Une promotion au rôle admin ou editor impose une nouvelle connexion.

## Comptes des familles

Les comptes des familles sont dans un service et une base séparés. Ce site l'appelle avec FAMILY_STAFF_KEY, et Caddy bloque les routes internes depuis l'extérieur. La permission `family.accounts` (admin, editor) permet d'importer un fichier, de renvoyer un code, de lier un martyr et d'annuler un compte non activé. Seul un admin peut afficher un code d'activation, car la personne qui le détient contrôle le compte. Chaque action est consignée dans le journal d'audit, sans coordonnées ni code. Le fichier importé n'est pas conservé et aucun mot de passe n'est envoyé. Aucun écran ne permet de lire les conversations des familles.

## Contacts des familles

Les champs testimonies.contact et notifications.recipient utilisent AES-256-GCM avec un nonce aléatoire de 12 octets par valeur. Le contexte lie le contact au code de suivi ou au type et au lien de notification. Les écrans réservés à la permission review, la vérification du retrait et le service de messagerie déchiffrent uniquement les valeurs nécessaires.

Avant le déploiement, générer une fois CONTACT_ENCRYPTION_KEY avec openssl rand -hex 32. Conserver ce secret séparément de la base, avec une sauvegarde sécurisée. Utiliser la même valeur pour le serveur, les migrations et le worker. Ne pas modifier cette clé sans rechiffrer les données. Une perte de clé rend ces coordonnées irrécupérables.

Sauvegarder la base, arrêter les écritures et le worker, puis exécuter npm run db:migrate avant de relancer les services. La migration vérifie les valeurs existantes et chiffre les anciennes coordonnées dans une transaction. En cas d’erreur, conserver les services arrêtés, vérifier la clé et relancer la migration. Les anciennes sauvegardes, les journaux PostgreSQL, les messages reçus dans Mailpit, le texte libre et les noms ne sont pas protégés par ce chiffrement de colonnes.

## Politique de sécurité du contenu

Le proxy génère un nonce aléatoire de 192 bits pour chaque réponse HTML publique ou administrative. Il transmet la politique au moteur de rendu Next.js et au navigateur. Le rendu dynamique évite de partager le nonce entre requêtes. Ne pas mettre ces pages en cache partagé. Le service worker conserve les pages publiques avec leurs propres en-têtes pour le mode hors connexion.

En production, les scripts utilisent un nonce et strict-dynamic. Les gestionnaires d’événements HTML sont désactivés. Les balises de style doivent provenir du site ou porter le nonce. Les attributs style restent possibles pour les composants React et la carte. En développement uniquement, le rechargement à chaud et le débogueur nécessitent des règles plus souples.
