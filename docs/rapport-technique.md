# Athar v2 · Rapport technique

## Finalité

Athar conserve les dossiers de la mémoire de la révolution tunisienne. Une famille peut proposer un témoignage et suivre sa décision sans compte public. La modération sépare les contributions reçues des contenus visibles. Les données de démonstration sont fictives.

## Choix techniques

| Couche | Technologies | Rôle et compromis |
|---|---|---|
| Interface | Next.js 16, React 19, TypeScript, Tailwind CSS 4 | Routes publiques en arabe, français et anglais, lecture RTL et espace administratif. Le rendu serveur simplifie le partage de liens. |
| Cartographie | Leaflet, MarkerCluster, tuiles OpenStreetMap | Le regroupement réduit le nombre de marqueurs. La disponibilité du fond dépend du fournisseur de tuiles. |
| Données | PostgreSQL 17, Drizzle ORM, Zod | Migrations SQL versionnées, validation des entrées et recherche de noms multilingue. |
| Identité | OTPAuth, QRCode | Second facteur TOTP pour l’administration. Le téléphone et le serveur doivent être à l’heure. |
| Médias | file-type, ClamAV, Sharp, FFmpeg | Contrôle du type et analyse antivirus. Le traitement vidéo tourne hors de la requête web et partage le volume des fichiers. |
| Courriel | Nodemailer, Mailpit, Gmail SMTP | Une file persistante dissocie dépôt et envoi. Les messages de test et les envois Gmail ont des états distincts. |
| Exploitation | Node.js 22, Docker Compose, Caddy | Un seul hôte suffit pour la démonstration. Il reste un point de panne unique. |

## Chemin des données

```mermaid
flowchart LR
  U[Public et administration] --> C[Caddy HTTPS + Coraza] --> A[Next.js]
  A --> D[(PostgreSQL)]
  A --> S[ClamAV]
  A --> F[(Volume médias)]
  V[Worker vidéo] --> D
  V --> F
  M[Worker courriel optionnel] --> D
  M --> E[Mailpit ou Gmail]
```

Les coordonnées sont chiffrées avec AES-256-GCM. Le journal d’audit permet de contrôler les opérations administratives. Sauvegarder ensemble la base et les médias, puis conserver séparément les clés. Tester une restauration avant d’importer de vraies données.

## Livraison sans VPS

GitHub Actions utilise PostgreSQL éphémère, vérifie les deux fichiers Compose, contrôle TypeScript, applique les migrations, charge les données fictives, exécute Vitest et construit l’image Linux. Après un push ou une exécution manuelle réussie sur `main`, le dépôt privé conserve l’image compressée pendant cinq jours.

Pour la démo, récupérer le code du même commit, préparer le fichier local comme indiqué dans le [README](../README.md) et décompresser le ZIP de l’artefact. Dans Bash, depuis la racine du dépôt :

```bash
docker load -i athar.tar.gz
export ATHAR_IMAGE="athar-app:$(git rev-parse HEAD)"
docker compose build clamav caddy
docker compose up -d --no-build
docker compose ps
```

L’image cible Linux amd64 et utilise le fournisseur de tuiles par défaut. Pour un autre fournisseur, reconstruire localement. Le démarrage applique les migrations. Avant toute mise à jour, sauvegarder la base et vérifier la compatibilité du schéma pour un éventuel retour à la version précédente.

## Contrôles avant présentation

- Vérifier `/api/health`, la recherche, la connexion TOTP et la modération.
- Attendre la disponibilité des signatures ClamAV avant le premier dépôt.
- Vérifier le traitement vidéo et les parcours clavier selon les guides [accessibilité](accessibility.md) et [performance](performance.md).
- Le Compose principal ne lance aucun envoi externe. Suivre le [guide courriel](mailpit.md) pour activer séparément le worker souhaité. Les liens locaux restent accessibles uniquement sur la machine de démonstration.
