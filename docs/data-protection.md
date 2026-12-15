# Protection des données personnelles

> **PROJET — à valider par le service juridique de la Fondation Fidaa.**
> Ce document décrit ce que fait le logiciel et propose des règles. Il ne constitue pas un avis juridique. Les durées de conservation, la base légale retenue et le contenu de la déclaration doivent être arrêtés par la fondation, responsable du traitement.

Cadre : **loi organique n° 2004-63 du 27 juillet 2004** portant sur la protection des données à caractère personnel, et **Instance nationale de protection des données personnelles (INPDP)**. Les données concernant des personnes décédées, leurs familles et des témoignages sur des faits liés à la révolution peuvent révéler des opinions politiques ou des données de santé (circonstances du décès, blessures) : la fondation doit les traiter comme **sensibles**, ce qui renforce l'exigence de consentement exprès et peut imposer une **autorisation** de l'INPDP plutôt qu'une simple déclaration.

## 1. Inventaire des données

| Table | Personnes concernées | Données | Publique ? |
|---|---|---|---|
| `martyrs` | martyrs (décédés) | nom et prénom (arabe, français), nom du père, rang sur la liste officielle, situation familiale (visible du personnel seulement), dates et lieux de naissance et de décès, coordonnées du lieu, gouvernorat, biographie, photographies (`media`) | **oui**, une fois le dossier publié par le personnel |
| `testimonies` | membres des familles, proches, témoins | **nom du témoin**, **lien de parenté**, **contact** (téléphone ou courriel), texte, fichier (photo, document, audio, vidéo), portée et date du consentement, date de retrait | le texte et le fichier seulement si publié, de portée « public » et non retiré ; le lien de parenté seul est affiché. **Le nom du témoin et son contact ne sont jamais publiés** |
| `candles` | visiteurs | prénom ou signature facultatifs, message facultatif, **empreinte d'IP** | prénom et message après modération ; jamais l'empreinte |
| `users` | personnel de la fondation | nom, courriel, empreinte scrypt du mot de passe, rôle, dernière connexion | non |
| `sessions` | personnel | empreinte du jeton de session, expiration | non |
| `login_attempts` | personnel (et toute personne tentant de se connecter) | courriel saisi, empreinte d'IP, succès, date | non |
| `audit_log` | personnel ; indirectement familles | auteur (courriel), action, objet, résumé, détails avant/après, empreinte d'IP | non (lecture réservée au rôle `admin`) |
| `notifications` | familles (boîte d'envoi), personnel | **contact** de la famille, message (code de suivi, décision) | non |
| `rate_hits` | tout client | compartiment contenant une empreinte d'IP, date | non |
| Volume `uploads` | familles, martyrs | fichiers envoyés (images ré-encodées **sans métadonnées EXIF/GPS**) | fichiers de dossiers : oui ; fichiers de témoignages : selon le témoignage |
| Journaux du conteneur | tout client | lignes d'erreur techniques | non |

**Aucune adresse IP n'est stockée en clair** : seule une empreinte `SHA-256(APP_SECRET | IP)` tronquée est conservée. Pas de cookie de mesure d'audience, pas de publicité, pas de traceur. Cookies déposés : `athar_session` (personnel connecté uniquement), `athar_locale` (langue choisie).

**Position du visiteur** (« Marche de la mémoire ») : demandée une fois, utilisée **dans le navigateur** pour calculer les distances, jamais envoyée au serveur.

**Requête vers un tiers** : par défaut, le navigateur charge les fonds de carte depuis le serveur public d'OpenStreetMap, qui voit donc l'adresse IP des visiteurs des pages de carte. Pour supprimer ce transfert, héberger un serveur de tuiles (voir [deployment.md](deployment.md)) et le désigner par `NEXT_PUBLIC_TILE_URL`.

## 2. Finalités

| Finalité | Données | Base proposée |
|---|---|---|
| Constituer et publier le registre de mémoire des martyrs | `martyrs`, `media` | mission de la fondation ; information et accord des familles recommandés avant publication |
| Recueillir, relire et publier des témoignages | `testimonies`, fichiers | **consentement exprès** du témoin, recueilli par case à cocher obligatoire, horodaté et versionné (`consent_at`, `consent_version`) |
| Informer la famille de la suite donnée | `contact`, `notifications` | consentement (même formulaire) |
| Bougie du souvenir | `candles` | action volontaire du visiteur |
| Sécurité, prévention des abus, preuve des opérations | empreintes d'IP, `login_attempts`, `audit_log` | intérêt légitime / obligation de sécurité (article 18 de la loi) |
| Administration | `users`, `sessions` | relation avec le personnel |

Aucune autre utilisation : ni prospection, ni profilage, ni cession, ni transfert hors de Tunisie si le serveur y est hébergé.

## 3. Minimisation (ce que fait le code)

- Formulaire de témoignage : **un seul** moyen de contact, nom, lien de parenté ; aucune pièce d'identité demandée.
- Images : réorientées puis **ré-encodées**, ce qui supprime toutes les métadonnées (dont la position GPS) ; nom de fichier d'origine abandonné.
- Export en masse des données ouvertes : **sans noms** par défaut (`OPEN_DATA_INCLUDE_NAMES=false`), coordonnées arrondies à ~1 km.
- Statistiques : tranches d'âge de moins de 3 personnes masquées (k-anonymat).
- API publique : champs listés un par un (liste blanche) ; un test vérifie qu'aucun `contact`, `ip`, nom de témoin ou texte non public n'apparaît dans aucune réponse.
- Journal d'audit : ne contient ni le contact des familles ni le texte des témoignages, seulement l'action, l'objet et les changements de statut.

## 4. Consentement : portées et retrait

| Portée choisie par la famille | Effet |
|---|---|
| **Public** (`public`) | publication possible dans le dossier du martyr après relecture |
| **Chercheurs** (`researchers`) | jamais publié ; consultable par le personnel et communicable à des chercheurs agréés par la fondation |
| **Archive** (`archive`) | jamais publié ; conservé par la fondation |

- Le serveur **refuse la publication** d'un témoignage sans consentement enregistré, après un retrait, ou de portée autre que « public » pour l'affichage.
- **Retrait** : à tout moment depuis la page « Suivre mon témoignage », avec le code de suivi **et** le contact donné au dépôt. Le retrait est immédiat : le texte et le fichier disparaissent des pages, de l'API et de `/media`. Il est inscrit au journal d'audit et notifié au personnel.
- Le retrait ne supprime pas la ligne (preuve du consentement et de son retrait). **Procédure proposée** : effacement du fichier et du texte par le personnel dans un délai d'un mois après le retrait, sauf demande contraire de la famille.

## 5. Durées de conservation (propositions)

| Donnée | Durée proposée | Mise en œuvre actuelle |
|---|---|---|
| Dossiers publiés des martyrs | illimitée (archive historique) | — |
| Témoignage publié ou conservé (consentement valide) | tant que le consentement n'est pas retiré | — |
| Témoignage refusé | 6 mois après la décision, puis suppression | **manuelle** (back-office) |
| Témoignage retiré | texte et fichier effacés sous 1 mois ; trace du consentement et du retrait conservée 5 ans | **manuelle** |
| Contact de la famille | tant que le témoignage est conservé, car il sert à retirer le consentement ; effacé 6 mois après un refus ou un retrait | `npm run db:purge` |
| Boîte d'envoi (`notifications`) | 6 mois | `npm run db:purge` |
| `login_attempts` | 6 mois | `npm run db:purge` |
| `rate_hits` | 24 heures | **automatique** (purge aléatoire dans `src/lib/rate.ts`) |
| Sessions | 8 heures | **automatique** (expiration ; purge à chaque connexion) |
| Journal d'audit | 5 ans minimum (preuve) ; ne pas supprimer de lignes isolées (la chaîne serait cassée) : archiver par période | — |
| Sauvegardes | 30 jours glissants, chiffrées | à configurer (voir [deployment.md](deployment.md)) |

`npm run db:purge` montre ce qui serait effacé ; `npm run db:purge -- --yes` l'efface et l'inscrit au journal d'audit. À planifier chaque nuit sur le serveur (cron), avec les droits du propriétaire de la base :

```bash
docker compose run --rm --entrypoint npm setup run db:purge -- --yes
```

Les textes et fichiers des témoignages (lignes « manuelle ») ne sont jamais effacés par ce script : cette décision reste humaine.

## 6. Droits des personnes

Accès, rectification, opposition et suppression (articles 32 et suivants de la loi). Point de contact affiché sur la page « Protection des données » : `DPO_EMAIL` (fichier `.env`).

| Demande | Comment le personnel la traite aujourd'hui |
|---|---|
| Accès d'une famille à son témoignage | page de suivi (code) ; sinon recherche par le personnel |
| Rectification d'un dossier de martyr | édition par un compte `editor`, tracée dans le journal |
| Retrait du consentement | en libre-service (page de suivi) ou par le personnel |
| Suppression | suppression par le personnel ; effacer aussi le fichier dans `uploads` |
| Héritiers d'un martyr demandant le retrait d'un dossier | dépublication (statut brouillon) puis décision de la fondation |

## 7. Sécurité (article 18)

Résumé ; détail dans [security.md](security.md) : HTTPS, mots de passe scrypt, contrôle d'accès par rôle, journal d'audit chaîné, IP en empreinte, fichiers vérifiés, base non exposée, sauvegardes chiffrées à mettre en place. Hébergement recommandé **en Tunisie**, sur un serveur maîtrisé par la fondation.

## 8. Liste de contrôle de la déclaration à l'INPDP

- [ ] Désigner le **responsable du traitement** (Fondation Fidaa, représentant légal) et, le cas échéant, le sous-traitant (hébergeur).
- [ ] Désigner la personne chargée des demandes (adresse `DPO_EMAIL`).
- [ ] Qualifier le traitement : présence de **données sensibles** → demande d'**autorisation** préalable plutôt que simple déclaration (à confirmer par le service juridique).
- [ ] Décrire les finalités (section 2) et les catégories de données (section 1).
- [ ] Indiquer les destinataires : personnel habilité par rôle ; public pour les seules données publiées ; chercheurs agréés pour la portée « chercheurs ».
- [ ] Indiquer le lieu d'hébergement et l'absence de transfert à l'étranger (ou déclarer le serveur de tuiles OpenStreetMap si conservé).
- [ ] Fixer les durées de conservation (section 5).
- [ ] Décrire les mesures de sécurité (section 7).
- [ ] Faire valider le **texte du consentement** (version `v1` dans le code) et la page « Protection des données » ; toute modification du texte doit incrémenter `consent_version`.
- [ ] Prévoir la procédure d'exercice des droits (section 6) et la tenue d'un registre des demandes.
- [ ] Prévoir la procédure en cas de violation de données (qui prévient qui, en combien de temps).
- [ ] Engagement de confidentialité signé par chaque membre du personnel ayant un compte.
