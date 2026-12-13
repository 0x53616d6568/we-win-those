# Mise en production

Tout le système tient dans `docker-compose.yml` : **Caddy** (HTTPS, seul service exposé), **l'application** Next.js, **PostgreSQL 17**, et en option **ClamAV**.

## Liste de contrôle

- [ ] Serveur Linux (2 vCPU, 4 Go de RAM, 40 Go de disque ; +2 Go de RAM avec l'antivirus), hébergé de préférence en Tunisie.
- [ ] Docker Engine 24+ et le plugin Docker Compose v2.
- [ ] Pare-feu : seuls les ports **22** (administration, restreint), **80** et **443** ouverts.
- [ ] Nom de domaine pointant vers le serveur (enregistrement `A`, et `AAAA` si IPv6).
- [ ] `.env` rempli, **aucun** `CHANGE_ME` restant, `DEMO_MODE=false`.
- [ ] Premier démarrage réussi, `https://<domaine>/api/health` répond `{"status":"ok","db":true}`.
- [ ] Mot de passe de l'administrateur changé après la première connexion (menu « حسابي »).
- [ ] Comptes nominatifs créés pour chaque membre du personnel (jamais de compte partagé).
- [ ] Données de démonstration absentes (`npm run db:clear-demo` si elles ont été chargées).
- [ ] Sauvegarde nocturne planifiée **et une restauration testée**.
- [ ] Empreinte du journal d'audit copiée régulièrement hors du serveur.
- [ ] Texte de consentement et page « Protection des données » validés par le service juridique ([data-protection.md](data-protection.md)).

## 1. DNS

Créer un enregistrement `A` (et `AAAA`) `memoire.example.tn → adresse IP du serveur`. Caddy obtient le certificat automatiquement dès que le nom résout vers le serveur et que les ports 80 et 443 sont joignables depuis Internet.

## 2. Configuration (`.env`)

```bash
git clone <dépôt> athar && cd athar
cp .env.example .env
openssl rand -hex 24   # → POSTGRES_PASSWORD (lettres et chiffres seulement)
openssl rand -hex 32   # → APP_SECRET
```

| Variable | Production |
|---|---|
| `SITE_DOMAIN` | `memoire.example.tn` |
| `SITE_URL` | `https://memoire.example.tn` (utilisée dans les QR codes : **ne plus la changer** une fois les plaques imprimées) |
| `POSTGRES_PASSWORD`, `APP_SECRET` | valeurs aléatoires ci-dessus. Changer `APP_SECRET` plus tard rend les anciennes empreintes d'IP incomparables (sans autre effet) |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | adresse réelle de l'administrateur, mot de passe d'au moins 10 caractères (à changer après la première connexion) |
| `DEMO_MODE` | `false` |
| `CONTACT_EMAIL`, `DPO_EMAIL` | adresses de la fondation |
| `OPEN_DATA_INCLUDE_NAMES` | `false` sauf décision contraire de la fondation |
| `MAX_VIDEO_MB` | 150 par défaut (Caddy plafonne à 200) |
| `COOKIE_SECURE` | `true` |

Protéger le fichier : `chmod 600 .env`. Il ne doit jamais être versionné (il est dans `.gitignore` et `.dockerignore`).

## 3. Premier démarrage

```bash
docker compose up -d --build
docker compose logs -f app
```

Au démarrage, `scripts/entrypoint.sh` : refuse de démarrer si `.env` contient encore `CHANGE_ME` (sauf en mode démonstration), attend la base, applique les migrations, crée les gouvernorats et le compte administrateur (et le jeu fictif si `DEMO_MODE=true`), puis lance le serveur. Ces étapes sont idempotentes : chaque redémarrage les rejoue sans rien dupliquer.

Vérifier :

```bash
curl -s https://memoire.example.tn/api/health
docker compose ps        # app doit être « healthy »
```

Puis importer les données réelles : [data-import.md](data-import.md).

## 4. HTTPS

- **Domaine public** : certificat Let's Encrypt obtenu et renouvelé automatiquement par Caddy ; redirection HTTP → HTTPS ; HTTP/2 et HTTP/3 ; HSTS envoyé par l'application.
- **`SITE_DOMAIN=localhost`** : certificat signé par l'autorité locale de Caddy (avertissement du navigateur, attendu). Pour faire confiance à cette autorité sur un poste : `docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt .` puis l'importer dans le magasin de certificats.
- **Serveur sans accès Internet** ou **certificat fourni par l'administration** : dans le `Caddyfile`, ajouter dans le bloc du site `tls /certs/site.crt /certs/site.key` et monter le dossier dans le service `caddy` (`- ./certs:/certs:ro`) ; ou `tls internal` pour un réseau fermé.
- Ne **jamais** publier le port 3000 de l'application : la limitation de débit se fonde sur l'en-tête `X-Forwarded-For` que Caddy fixe lui-même.

## 5. Sauvegardes et restauration

```bash
./scripts/backup.sh /srv/athar-backups
```

Produit `athar-db-<date>.dump` (format `pg_restore`) et `athar-uploads-<date>.tar.gz`. Planification nocturne (cron de `root` ou d'un utilisateur du groupe `docker`) :

```cron
30 2 * * * cd /opt/athar && ./scripts/backup.sh /srv/athar-backups >> /var/log/athar-backup.log 2>&1
0 4 * * * find /srv/athar-backups -type f -mtime +30 -delete
```

Les sauvegardes contiennent des **données personnelles** : les chiffrer avant de les copier hors du serveur, par exemple `gpg --symmetric --cipher-algo AES256 fichier` ou `age`, puis `rsync` vers une seconde machine.

Restauration (remplace le contenu actuel, demande confirmation) :

```bash
./scripts/restore.sh /srv/athar-backups/athar-db-<date>.dump /srv/athar-backups/athar-uploads-<date>.tar.gz
```

**Tester une restauration** au moins une fois par trimestre, sur une autre machine.

### Empreinte du journal d'audit

Le journal est chaîné : chaque ligne contient l'empreinte de la précédente. Pour qu'un administrateur de la base ne puisse pas réécrire toute la chaîne sans être détecté, conserver régulièrement la dernière empreinte ailleurs (courriel, registre papier) :

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "select id, at, hash from audit_log order by id desc limit 1"'
```

## 6. Mises à jour

```bash
./scripts/backup.sh /srv/athar-backups      # toujours avant
git pull
docker compose up -d --build                 # reconstruit l'image ; les migrations s'appliquent au démarrage
docker compose logs -f app
docker image prune -f
```

Mises à jour de sécurité : `docker compose pull` (images `postgres`, `caddy`, `clamav`) puis `up -d` ; pour les dépendances de l'application, `npm audit` sur un poste de développement, mise à jour, tests (`npm test`), puis déploiement comme ci-dessus.

Après une modification des règles de normalisation des noms (`src/lib/names.ts`) : `docker compose exec app npm run db:reindex`.

## 7. Tuiles de carte auto-hébergées

Par défaut, le navigateur des visiteurs charge les fonds de carte depuis `tile.openstreetmap.org` : c'est la **seule** ressource tierce du site, et la politique d'usage d'OpenStreetMap limite les sites à fort trafic. Pour tout héberger :

1. Télécharger l'extrait Tunisie (`tunisia-latest.osm.pbf`, Geofabrik) et produire un fichier `tunisia.mbtiles` (par exemple avec Planetiler ou OpenMapTiles).
2. Ajouter un service de rendu raster, par exemple `maptiler/tileserver-gl` (licence BSD) monté sur ce fichier, et une route dans le `Caddyfile` : `handle_path /tiles/* { reverse_proxy tiles:8080 }`.
3. Dans `.env` : `NEXT_PUBLIC_TILE_URL=https://memoire.example.tn/tiles/styles/basic/{z}/{x}/{y}.png`.
4. `docker compose up -d --build` (l'adresse est compilée dans les pages et dans la politique de sécurité du contenu).

Garder la mention « © les contributeurs d'OpenStreetMap » (licence ODbL), affichée par la carte.

## 8. Antivirus (profil `antivirus`)

```bash
# dans .env
CLAMAV_HOST=clamav
CLAMAV_PORT=3310

docker compose --profile antivirus up -d
```

Le premier démarrage de ClamAV télécharge les signatures (plusieurs minutes, ~2 Go de RAM). Ensuite, chaque fichier envoyé (témoignages, photos du back-office) est analysé avant d'être enregistré ; un fichier infecté est refusé. Si ClamAV est déclaré mais injoignable, l'envoi échoue (comportement fermé par défaut) : surveiller le conteneur.

## 9. Préparation à un audit de l'ANCS

L'Agence nationale de la cybersécurité peut auditer une plateforme publique. Éléments à préparer :

| Pièce | Où la trouver |
|---|---|
| Architecture et flux | [architecture.md](architecture.md) |
| Mesures de sécurité et limites connues, par point OWASP | [security.md](security.md) |
| Protection des données, registre des traitements | [data-protection.md](data-protection.md) |
| Liste des composants et licences | [CREDITS.md](../CREDITS.md), `package-lock.json` |
| Preuves de tests | sortie de `npm test` et de la CI (`.github/workflows/ci.yml`) |
| Journal d'audit et vérification de son intégrité | back-office → « سجل التدقيق » |
| Politique de sauvegarde et preuve de restauration | section 5 ci-dessus, journal des tests de restauration |
| Procédure de gestion des comptes (création, désactivation au départ d'un agent) | back-office → « المستخدمون والصلاحيات » |

Avant l'ouverture au public, recommandé : test d'intrusion externe, durcissement du système hôte (mises à jour automatiques, SSH par clé uniquement, `fail2ban`), double authentification ou filtrage par IP de `/admin` (voir les limites dans [security.md](security.md)), supervision (disponibilité de `/api/health`, espace disque, expiration des certificats).
