# API publique et données ouvertes

L'API donne accès, en lecture seule, à tout ce que le registre publie. Pas de compte, pas de clé.

- Adresse de base : `https://<domaine>/api/v1`
- Description complète, lisible par machine (OpenAPI 3.1) : **`/api/v1/openapi.json`**
- Présentation sur le site : page « Données ouvertes » (`/fr/developers`)

## Règles générales

| Sujet | Règle |
|---|---|
| Format | JSON en UTF-8 ; noms de champs en `snake_case` |
| Contenu | uniquement les dossiers et mémoriaux **publiés** |
| Témoignages | uniquement ceux publiés avec consentement à l'affichage **public** et non retiré ; ni le nom du témoin ni ses coordonnées ne sont exposés (seul le lien de parenté l'est) |
| Langues | les champs traduits sont des objets `{ "ar": …, "fr": …, "en": … }` |
| Limite | **120 requêtes par minute** et par client ; au-delà, `429` avec l'en-tête `Retry-After: 60` |
| Cache | `Cache-Control: public, max-age=60` |
| CORS | ouvert en lecture (`Access-Control-Allow-Origin: *`, méthodes `GET` et `OPTIONS`) |
| Erreurs | toujours `{ "error": { "code": "…", "message": "…" } }` — codes : `invalid_parameter` (400), `not_found` (404), `rate_limited` (429), `server_error` (500) |
| Données fictives | les dossiers complets (`/martyrs/{publicId}`), les mémoriaux (`/monuments/{slug}`), les événements et les lignes d'export de démonstration portent `"is_demo": true` (les entrées résumées des listes `/martyrs` et `/monuments` ne portent pas ce champ : suivre leur `url`) |

## Points d'accès

| Méthode et chemin | Rôle |
|---|---|
| `GET /martyrs` | rechercher et lister les dossiers |
| `GET /martyrs/{publicId}` | un dossier complet |
| `GET /monuments` | les mémoriaux (filtre `region`) |
| `GET /monuments/{slug}` | un mémorial et les martyrs qu'il honore |
| `GET /regions` | les 24 gouvernorats |
| `GET /events` | la chronologie |
| `GET /stats` | chiffres agrégés |
| `GET /export/martyrs.csv` · `.json` · `.geojson` | export en masse du registre |
| `GET /export/monuments.csv` | export des mémoriaux |
| `GET /openapi.json` | description de l'API |

### `GET /martyrs`

| Paramètre | Type | Description |
|---|---|---|
| `q` | texte (80 caractères max.) | nom, en arabe ou en caractères latins ; tolère graphies, voyelles, hamzas et fautes de frappe |
| `region` | code | gouvernorat (voir `/regions`), par exemple `kasserine` |
| `from`, `to` | date `AAAA-MM-JJ` | période du martyre, bornes incluses |
| `place` | texte | lieu du martyre, en arabe ou en français |
| `sort` | `relevance`, `name`, `date`, `date_desc` | tri ; par défaut la pertinence si `q` est donné, sinon la date |
| `page` | entier ≥ 1 | page (1 par défaut) |
| `page_size` | entier 1–100 | taille de page (20 par défaut) |

```bash
curl "https://<domaine>/api/v1/martyrs?q=wassim+tlili"
curl "https://<domaine>/api/v1/martyrs?region=kasserine&from=2011-01-08&to=2011-01-10&sort=date&page_size=50"
```

Réponse (valeurs fictives) :

```json
{
  "data": [
    {
      "id": "ATH-0017",
      "name": { "ar": "وسيم التليلي", "fr": "Wassim Tlili" },
      "birth_date": "1989-04-12",
      "death_date": "2011-01-09",
      "death_place": { "ar": "القصرين", "fr": "Kasserine" },
      "region": { "code": "kasserine", "name": { "ar": "القصرين", "fr": "Kasserine", "en": "Kasserine" } },
      "permalink": "https://<domaine>/m/ATH-0017",
      "url": "https://<domaine>/api/v1/martyrs/ATH-0017"
    }
  ],
  "meta": { "total": 1, "page": 1, "page_size": 20, "pages": 1 },
  "links": { "self": "…", "next": null, "prev": null }
}
```

Pour tout parcourir, suivre `links.next` jusqu'à ce qu'il vaille `null`.

### `GET /martyrs/{publicId}`

Renvoie `{ "data": { … } }` avec : `id`, `name`, `first_name`, `last_name`, `father_name`, `official_number`, `birth_date`, `birth_place`, `death_date`, `death_place`, `coordinates`, `region`, `biography` (trois langues), `gallery`, `testimonies`, `memorials`, `candles`, `is_demo`, `record_hash`, `updated_at`, `permalink`.

Dans `gallery`, `caption` est traduit (`ar`, `fr`, `en`) ; l'adresse (`address`) d'un mémorial l'est aussi. `fr` et `en` valent `null` tant qu'ils ne sont pas saisis : afficher alors l'arabe.

`record_hash` est l'empreinte SHA-256 du contenu du dossier : un chercheur qui la note avec sa citation peut vérifier plus tard que le texte n'a pas changé.

### `GET /stats`

Totaux, répartition par gouvernorat, par jour et par tranche d'âge. Une tranche d'âge qui regroupe moins de `meta.k_anonymity` personnes (3) est renvoyée avec `"count": null`, pour que personne ne puisse être identifié par recoupement.

## Exports

| Fichier | Format |
|---|---|
| `/export/martyrs.csv` | CSV, UTF-8 avec BOM (s'ouvre directement dans un tableur, texte arabe intact) |
| `/export/martyrs.json` | JSON : `{ generated_at, includes_names, count, data: [...] }` |
| `/export/martyrs.geojson` | GeoJSON, un point par dossier |
| `/export/monuments.csv` | CSV des mémoriaux |

Le cahier des charges demande l'export des **données non personnelles**. Par défaut, l'export en masse ne contient donc **pas de noms** : identifiant, année de naissance, âge, date et lieu du martyre, gouvernorat, coordonnées arrondies à deux décimales (environ un kilomètre), lien permanent. Les noms restent consultables dossier par dossier. La fondation peut décider de les inclure dans l'export avec `OPEN_DATA_INCLUDE_NAMES=true`.

Les cellules commençant par `=`, `+`, `-` ou `@` sont neutralisées pour éviter l'exécution de formules dans un tableur.

## Citer le registre

Indiquer le lien permanent et la date de consultation, par exemple :

> Fondation Fidaa, « Athar — Registre numérique de la mémoire de la révolution », dossier ATH-0017, `https://<domaine>/m/ATH-0017` (consulté le …).

## Licence de réutilisation

À fixer par la Fondation Fidaa. **Proposition, non définitive** : Creative Commons Attribution 4.0 (CC BY 4.0) pour les données non personnelles, avec obligation de citer la source et de respecter la dignité des martyrs et de leurs familles.
