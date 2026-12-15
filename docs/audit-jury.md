# Athar — Revue fonctionnelle du 14 décembre 2026

Référence : cahier des charges du registre numérique de la mémoire de la révolution, sections 3 à 9. Revue de la copie locale fondée sur 09be674, y compris les changements non publiés. Les vérifications utilisent uniquement des fiches fictives. Les poids ci-dessous sont ceux du jury, sans estimation de note.

> **Mise à jour du 15 décembre 2026 (`2190163`).** Cette revue est antérieure aux audits du 15 décembre (`audit-hackathon.md`, `audit-jury-severe.md`, mesurés à `59fbcf0`) : elle est conservée comme trace de contrôle du 14 décembre et ne décrit plus l'état courant. Depuis : convergence du site web vers le langage de l'application mobile (phases 0–1 de `design-elevation-plan.md`), scène de bougie animée portée sur `/candle`, suppression de l'ancien outil de lecture (le réglage de taille vit désormais dans le menu d'accessibilité, voir `accessibility.md`).

## Couverture et preuves

| Critère | Éléments observés | Vérification à terminer |
|---|---|---|
| Fonctions · 25 points | Les fiches, la recherche par nom, le tri, les filtres et les suggestions existent. Recherche et fiche ATH-0001 vérifiées sur le site local. La carte, ses regroupements et les monuments sont accessibles. Le code prévoit des QR PNG, SVG et PDF et le téléchargement en lot. | Imprimer un QR puis le lire avec un autre téléphone sur une URL accessible. Contrôler le contenu de chaque format et les liens de l’archive. |
| Témoignages · même critère | Les trois étapes, la validation des champs et le reçu simulé ont été parcourus en arabe, français et anglais. Le consentement précède l’envoi. Les statuts sont proposés, en examen, publiés et rejetés. | Répéter un cycle réel sur données fictives avec traitement vidéo, modération, réception familiale et retrait du consentement. Le test Gmail des alertes administratives ne couvre pas les familles. |
| Sécurité · 15 points | Rôles, double authentification de l’administration, audit, chiffrement des contacts, ClamAV et limites applicatives. Coraza testé sur le port 3215 en prévention. Le service direct sur 3212 ne traverse pas Coraza. | Contrôler la configuration HTTPS sur l’hôte final, les sauvegardes et la restauration. Valider les parcours d’administration avec les protections finales. |
| Hébergement, qualité et documentation · 20 points | Compose, migrations, import CSV/JSON, guide utilisateur et documentation technique disponibles. OpenAPI et les exports des fiches CSV, JSON et GeoJSON ont répondu en local. Tests de recherche, authentification et permissions présents. | Refaire une installation sur une machine vierge. Relancer la CI sur le nouveau commit. L’ancienne exécution réussie ne couvre pas les changements locaux. |
| Expérience et accessibilité · 15 points | Arabe RTL, français, anglais, accès direct à la recherche et au suivi, option de lecture agrandie, filtres facultatifs, erreurs contextualisées et copie du code. Les contrôles automatisés ne certifient pas WCAG 2.1 AA. | Vérifier avec lecteur d’écran, zoom et clavier. Faire essayer le service à de vrais visiteurs, dont des personnes âgées. |
| Originalité · 15 points | Frise, marche de mémoire, bougies, statistiques, API et mode hors ligne partiel. Les noms et chiffres fictifs ne constituent pas des données historiques. | Tester hors connexion après une première visite dans une version de production et vérifier les crédits. Aucun récit réel ne doit être généré. |
| Présentation et équipe · 10 points | Film de deux minutes et visite interactive locale disponibles dans le dossier de travail. | Confirmer l’URL de démonstration et la remise des supports. Répéter cinq minutes de présentation puis cinq minutes de démonstration. |

Mise à jour du 15 décembre : la refonte de l’en-tête avait cassé ce script. Il est réparé et couvre 27 parcours, voir [accessibility.md](accessibility.md).

L’exécution du 14 décembre des 24 parcours Playwright et axe sur le port 3215 a abouti sans erreur signalée. Le parcours de lecture agrandie a aussi vérifié le reçu simulé dans les trois langues à 320 pixecan ls.

## Séance avec des visiteurs peu habitués au numérique

Proposer ces tâches oralement, sans indiquer les boutons. Utiliser un téléphone et des données fictives. Noter le résultat, les hésitations et le besoin d’aide sans enregistrer le nom de la personne.

1. « Le texte vous paraît petit. Montrez-moi comment vous le rendriez plus lisible. »
2. « Retrouvez Imed dans le registre et ouvrez sa fiche. » Ensuite, demander de retrouver les résultats dans l’autre langue.
3. « Vous souhaitez partager un souvenir. Montrez-moi où commencer et comment revenir à l’étape précédente. » S’arrêter avant l’envoi.
4. « Vous avez déjà un code. Où vérifieriez-vous l’avancement ? »

Si plusieurs visiteurs hésitent au même endroit, revoir d’abord le libellé ou l’ordre des choix. Vérifier aussi si le visiteur comprend la différence entre envoyer une contribution et autoriser sa publication. Ne pas recueillir de témoignage personnel pendant l’exercice.

## Démonstration en cinq minutes

| Temps | Parcours |
|---|---|
| 0:00 – 0:45 | Montrer le bandeau de simulation, le grand texte et la page arabe. |
| 0:45 – 1:45 | Rechercher un nom, passer au français, ouvrir une fiche puis la carte. |
| 1:45 – 2:30 | Montrer un monument et son QR préparé à l’avance. |
| 2:30 – 3:30 | Parcourir le formulaire, expliquer la validation, le consentement et le code de suivi. |
| 3:30 – 4:30 | Ouvrir une session de relecture déjà préparée, montrer la file et les décisions. |
| 4:30 – 5:00 | Conclure sur la mémoire des familles et les conditions de passage aux données de la Fondation. |

## Reproduction locale

Depuis la racine du dépôt, sur la version de démonstration protégée, dans PowerShell :

```powershell
$env:A11Y_URL = "http://localhost:3215"
npm.cmd run test:a11y
node scripts/test-reading.mjs
```

Le second script vérifie la largeur de 320 pixels et intercepte l’envoi de la contribution pour simuler un reçu. Le bouton de copie est testé avec un presse-papiers factice. Les vraies données de la Fondation, le fonctionnement en réseau public et la remise de courriels familiaux sont hors de ce test.
