# Pare-feu web d’Athar

La pile Docker Compose utilise Caddy avec Coraza et les règles OWASP CRS embarquées. Le serveur termine la connexion HTTPS, applique les plafonds de taille et analyse les requêtes avant de les transmettre à Next.js. Le mode initial est **DetectionOnly**. Une correspondance avec une règle ne bloque pas la requête. Les limites de taille, les contrôles d’accès et ClamAV restent actifs.

## Mise en service

Depuis la racine du dépôt, préparer le fichier .env comme indiqué dans le README. Pour une première installation, utiliser `docker compose up -d --build`. Pour une pile existante, reconstruire le service avec `docker compose up -d --build --no-deps caddy`. Le nouveau Caddyfile exige le module Coraza. Conserver ensemble le fichier et son image pour un éventuel retour de version.

Les accès directs à Next.js, dont le port de développement 3212, ne passent pas par le pare-feu. En production, publier uniquement les ports de Caddy.

## Connexions lentes

Caddy accorde 20 secondes à la réception des en-têtes HTTP. Ce délai ne fixe aucune limite à la durée du transfert du corps de la requête. Les quotas applicatifs existants restent inchangés. Le test réduit ce délai à deux secondes et vérifie qu’un formulaire dont le corps arrive en plusieurs secondes est transmis intégralement. Cette mesure ne protège pas contre une saturation du lien réseau.

## Activer la prévention

Après validation en recette, définir `ATHAR_WAF_MODE=On` dans le fichier .env du déploiement puis exécuter `docker compose up -d --no-deps --force-recreate caddy`. La valeur initiale `DetectionOnly` conserve la détection sans blocage. Pour revenir à cette configuration, rétablir la valeur et recréer uniquement Caddy. Le changement de mode ne nécessite aucune migration.

Pour une démonstration locale, utiliser le nom d’hôte localhost. Une adresse IP numérique déclenche un avertissement de la règle 920350. Cette règle reste active. Une seule exception concerne le nom de fichier du client de rechargement Turbopack en développement (règle 932130). Les paramètres, les cookies et les autres noms de fichiers restent inspectés.

## Vérification hors production

Avec Docker et Node.js 22, exécuter les deux commandes suivantes.

```sh
docker build -t athar-caddy:waf -f docker/Caddy.Dockerfile docker
node scripts/test-waf.mjs
```

Le test exécute successivement les deux modes et utilise un service factice et un port éphémère sur la boucle locale. Une règle temporaire reconnaît un marqueur de test. Les seuils de taille réduits et cette règle existent uniquement dans la copie de test. Le test vérifie la transmission du JSON, des formulaires et des pièces jointes. Il vérifie aussi le refus du type text/plain en prévention, le chargement du client de développement et la confidentialité des journaux. Aucune donnée de la base ni aucun courriel ne sont nécessaires.

## Confidentialité et limites

Consulter `docker compose logs --since 30m caddy` et rechercher les lignes `athar.waf`. Le filtre extrait le niveau et le numéro de règle. Les journaux d’audit détaillés de Coraza restent désactivés. Les événements du pare-feu sont distincts du journal applicatif et ne déclenchent pas de courriel.

L’inspection des corps est limitée au premier Mio pour les requêtes ordinaires. Les corps multipart sont exclus de cette inspection pour éviter une seconde mise en mémoire des vidéos et des témoignages. Les fichiers restent soumis à la validation applicative et à ClamAV. Les réponses ne sont pas inspectées.

Avant tout passage au blocage, reproduire les parcours normaux de recherche, d’administration et de dépôt sur un environnement de recette avec des données fictives. Relever les numéros de règle concernés, examiner les faux positifs et valider les exceptions ciblées. Vérifier aussi le comportement pendant les transferts lents.

Documentation de référence — [Coraza pour Caddy](https://github.com/corazawaf/coraza-caddy/tree/v2.7.0) et [réglage des faux positifs OWASP CRS](https://coreruleset.org/docs/2-how-crs-works/2-3-false-positives-and-tuning/).
