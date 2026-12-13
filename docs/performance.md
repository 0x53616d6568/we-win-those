# Performances mobiles

Accueil arabe /ar, serveur de production Next.js local, base de démonstration sans registre complet. Lighthouse 13.8.0 en mode mobile avec Chrome sans extensions. Trois chargements indépendants par version, médiane calculée séparément pour chaque mesure.

| Mesure | Avant | Après |
| --- | ---: | ---: |
| Score | 89 | 99 |
| Premier affichage FCP | 0,81 s | 0,82 s |
| Affichage principal LCP | 3,79 s | 1,90 s |
| Temps de blocage TBT | 41 ms | 123 ms |
| Décalage visuel CLS | 0,001 | 0,001 |
| Transfert total | 899 Kio | 484 Kio |
| JavaScript transféré | 154 Kio | 154 Kio |

Scores individuels avant 88, 89, 89 et après 99, 99, 97. Le temps de blocage a augmenté et doit être surveillé sur téléphone. Ces mesures locales ne prédisent pas les résultats sur le serveur public avec la base complète.

Pour reproduire, démarrer le serveur de production après compilation, puis exécuter trois fois `npx lighthouse@13.8.0 http://127.0.0.1:3211/ar --only-categories=performance --chrome-flags="--headless --disable-extensions"` en adaptant le port. Les variantes WebP sont livrées avec le projet. Après modification des illustrations sources, les régénérer avec `node scripts/optimize-home.mjs`.
