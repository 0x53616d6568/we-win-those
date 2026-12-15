# Accessibilité du registre

## Vérification automatisée

Lancer l’application avec des données fictives puis exécuter `npm run test:a11y`. Le script utilise Chrome installé sur le poste. Définir A11Y_BROWSER=chromium pour utiliser Chromium installé par Playwright. A11Y_URL permet de cibler une autre adresse de développement.

Les 27 parcours couvrent des pages publiques en arabe, français et anglais et la connexion du personnel. Playwright vérifie le lien d’évitement, la navigation au clavier, la fermeture de chaque menu avec Échap, la direction de lecture et la visibilité des commandes de navigation à 320, 1024 et 1280 pixels. Les trois parcours de témoignage vérifient le déplacement du focus en cas d’erreur et à chaque étape sans déposer de données. Les règles automatisables WCAG 2.1 A et AA sont analysées par axe-core à 320 et 1280 pixels.

## Vérifications humaines avant livraison

- Parcourir les écrans authentifiés avec un compte de démonstration, y compris la double authentification et les formulaires de modération.
- Utiliser NVDA et VoiceOver pour contrôler l’ordre de lecture, les annonces de résultat, les libellés et le changement de langue.
- Examiner les contenus avec zoom à 200 % et 400 %, contraste forcé et mouvements réduits.
- Avec les données autorisées, vérifier les descriptions des images, les sous-titres synchronisés, les transcriptions et les alternatives aux informations visuelles des vidéos.
- Vérifier la galerie, la carte et les parcours géolocalisés avec du contenu réel autorisé et une navigation exclusivement clavier.

Ces tests ne constituent pas une certification WCAG.
