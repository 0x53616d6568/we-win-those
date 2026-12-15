# Choix techniques

Le cahier des charges impose des technologies **open source**. Ce document justifie chacune en quelques lignes. Le critère commun : un service public de mémoire doit pouvoir être hébergé, maintenu et audité **par la fondation elle-même**, sur un seul serveur, pendant des décennies, sans dépendre d'un fournisseur.

## Principes

1. **Aucun service externe** : ni base de données en nuage, ni service de recherche, ni envoi de courriels par une plateforme, ni mesure d'audience. La seule ressource tierce par défaut est le fond de carte OpenStreetMap, remplaçable par un serveur interne ([deployment.md](deployment.md)).
2. **Aucun CDN** : scripts, styles, polices, icônes et limites des gouvernorats sont servis par le site lui-même. Une coupure d'un service étranger ne casse rien ; aucun visiteur n'est suivi par un tiers.
3. **Aucune IA générative dans le contenu** : biographies et témoignages viennent de la fondation et des familles. La recherche tolérante et « Interroger Athar » reposent sur des règles écrites et testées, pas sur un modèle de langage : chaque réponse est une liste de dossiers existants.
4. **Peu de pièces** : trois conteneurs. Recherche, limitation de débit, journal d'audit et sessions vivent dans PostgreSQL.
5. **Installation en une commande** : `docker compose up -d --build`.

## Composants

| Choix | Pourquoi | Alternatives écartées |
|---|---|---|
| **Next.js 16 / React 19** (MIT) | Un seul projet TypeScript pour les pages publiques rendues côté serveur (rapides sur mobile, lisibles par les moteurs de recherche et les lecteurs d'écran), le back-office, l'API et les traitements de formulaires (actions serveur). Prise en charge native du rendu par langue et de la mise en page de droite à gauche. Très large communauté : facile de trouver des développeurs en Tunisie | Laravel, Django : excellents, mais deux langages (serveur + JavaScript pour la carte et les enregistrements audio) ; SPA + API séparée : deux applications à maintenir |
| **PostgreSQL 17 + `pg_trgm`** (licence PostgreSQL) | Base relationnelle robuste, transactions, sauvegarde standard (`pg_dump`). L'extension `pg_trgm` fournit la similarité par trigrammes, indexée (GIN), qui absorbe fautes de frappe et variantes de translittération : pas besoin d'Elasticsearch | MySQL (pas d'équivalent aussi simple à `pg_trgm`), Elasticsearch / Meilisearch (un service de plus à héberger et sécuriser) |
| **Drizzle ORM** (Apache-2.0) + **node-postgres** (MIT) | Schéma décrit en TypeScript (`src/db/schema.ts`), migrations SQL lisibles générées et versionnées (`drizzle/`), requêtes typées et toujours paramétrées (protection contre l'injection SQL), pas de moteur binaire | Prisma (moteur binaire, SQL moins maîtrisé), SQL brut (pas de typage) |
| **Leaflet** (BSD-2) + **Leaflet.markercluster** (MIT) + **OpenStreetMap** (ODbL) | Carte légère (~40 Ko), fonctionne sur les téléphones modestes, sans clé d'API. Les tuiles OSM sont libres et remplaçables par un serveur interne | Google Maps, Mapbox (clé, coût, suivi des visiteurs, dépendance) ; MapLibre GL (plus lourd, WebGL) |
| **Tailwind CSS 4** (MIT) | Styles écrits à côté du balisage, propriétés logiques (`ms-`, `pe-`, `start`) qui s'inversent seules en arabe, aucune feuille de style morte en production | Bootstrap (visuel générique, RTL moins naturel) |
| **sharp** (Apache-2.0, libvips) | Ré-encodage des images envoyées : rotation, redimensionnement, **suppression de toutes les métadonnées** (dont la position GPS), format WebP léger | ImageMagick (surface d'attaque historique plus grande) |
| **file-type** (MIT), **zod** (MIT) | Détection du vrai type d'un fichier par ses octets ; validation de toutes les entrées | — |
| **qrcode**, **pdf-lib**, **JSZip** (MIT) | QR codes et plaques imprimables des mémoriaux générés sur le serveur, sans service en ligne | services de génération de QR en ligne (dépendance, traçage) |
| **Caddy 2** (Apache-2.0) | HTTPS automatique (Let's Encrypt) en dix lignes de configuration, HTTP/2 et HTTP/3, compression, limites de taille de requête | Nginx + Certbot (plus de configuration et de pièces) ; Traefik (configuration plus complexe pour ce besoin) |
| **Docker / Docker Compose** (Apache-2.0) | Installation et mise à jour reproductibles en une commande ; même image en test et en production ; utilisateur non root | installation manuelle (dérive entre serveurs) |
| **Vitest** (MIT) + **tsx** (MIT) | Tests rapides en TypeScript sans compilation séparée, sur une vraie base PostgreSQL de test ; scripts de maintenance (migration, import, données de démonstration) exécutés directement | Jest (configuration TypeScript/ESM plus lourde) |
| **Polices auto-hébergées** (SIL OFL 1.1) | Rendu identique partout, aucun appel à un service de polices | Google Fonts (requête vers un tiers à chaque visite) |

## Identité visuelle : « la pierre et le verre »

Le site doit être digne, sobre et tunisien, sans pathos ni imagerie militante.

- **La pierre** : un fond **calcaire ivoire** légèrement texturé, comme les stèles et les monuments ; les cartes de contenu sont des surfaces claires posées dessus.
- **Le verre** : quelques panneaux translucides (classe `.glass`) pour les éléments qui flottent au-dessus de la carte ou des images — la transparence de la mémoire, le regard à travers le temps.
- **Les couleurs du drapeau, avec retenue** : le **rouge** (`flame`, #C8102E) est l'unique accent fort ; la **feuille d'or** (`gold`) sert à l'ornement, aux filets et aux bougies. Tous les contrastes respectent WCAG 2.1 AA.
- **Les inscriptions** : **Reem Kufi** pour les titres arabes, d'après l'écriture coufique des inscriptions de Kairouan ; **Cinzel** pour les titres latins, d'après les capitales lapidaires romaines de Dougga et de Carthage ; **Aref Ruqaa** pour les paroles des familles ; **Readex Pro** pour le texte courant dans les deux écritures.
- **Une bande de mosaïque romaine** (`.mosaic-band`) encadre le site : la longue mémoire du pays, des mosaïques du Bardo à aujourd'hui.

Les photographies de démonstration sont des illustrations générées, sans personne ni lieu réel (voir [CREDITS.md](../CREDITS.md)) ; elles seront remplacées par les images de la fondation.

## Déroulé du développement sur les 48 heures

Ce tableau est établi à partir de l'historique Git des deux dépôts (site et application mobile). Les auteurs sont les noms de compte Git.

| Période | Ce qui a été fait | Auteurs |
|---|---|---|
| 13 déc., 14 h 37 – 15 h 30 | Première version du site ; dépôt de l'application mobile créé | 0x53616d6568 |
| 13 déc., 19 h – 20 h | Double authentification, dépôts protégés, traitement des médias et des courriels, Docker Compose, intégration continue | Heaven0 |
| 13 déc., 21 h 30 – 23 h | Refonte « Archive vivante de la mémoire », identité visuelle, menus | 0x53616d6568, Gharbi Majd |
| 14 déc., 3 h – 4 h | Surveillance de sécurité, pare-feu web, outils de lecture accessible, documents d'architecture | Heaven0 |
| 14 déc., 18 h – 19 h | Mur des martyrs ; durcissement des rôles de base de données et des envois ; écrans de l'application et service des familles | Gharbi Majd, Heaven0, 0x53616d6568 |
| 14 déc., 19 h – minuit | Mur en 3D relié au registre ; vérification du pare-feu ; espace familles de l'application | Gharbi Majd, Heaven0, 0x53616d6568 |
| 15 déc., 3 h – 5 h | Carte et bougie de l'application, accès mobile des familles, API des bougies et du suivi, plan d'hébergement | 0x53616d6568, Heaven0 |
| 15 déc., à partir de 5 h 45 | Import des comptes familles, champs de la fiche officielle, revue complète par rapport au cahier des charges et corrections | Gharbi Majd |

### Décisions qui ont changé en cours de route

- **Service des familles séparé** : les échanges privés ont leur propre base, pour qu'une faille du site public n'y donne pas accès.
- **Administration sur le site, espace familles dans l'application** : chaque public a un seul endroit à connaître, et le personnel ne lit pas les conversations.
- **Import** : le fichier est vérifié ligne par ligne avant toute création, et les lignes fausses peuvent être ignorées sans bloquer les bonnes.
- **Nom du témoin** : la fiche publique n'affiche que le lien de parenté, conformément à ce qui est promis aux familles.

### Reporté

- Envoi de SMS et de courriels réels aux familles : il dépend d'un fournisseur choisi par la fondation.
- Test d'intrusion externe et essais avec lecteur d'écran par de vrais utilisateurs.

L'usage des assistants de programmation par IA est déclaré dans [CREDITS.md](../CREDITS.md).
