# Gowaru-Vega

Portage des 42 fournisseurs français de [Gowaru Nuvio Providers](https://github.com/Gowaru/gowaru-nuvio-providers) vers le format natif de Vega.

## Installation dans Vega 6.0.1

URL de source à ajouter dans Vega :

`https://github.com/nabla31/Gowaru-Vega`

URL directe du manifeste :

`https://raw.githubusercontent.com/nabla31/Gowaru-Vega/refs/heads/main/manifest.json`

N'utilisez pas `https://raw.githubusercontent.com/nabla31/Gowaru-Vega/main/manifest.json` : Vega 6.0.1 refuse cette URL avec le message « Invalid source ».

## Comment ça fonctionne

Les fournisseurs Nuvio ne savent pas parcourir un catalogue : ils reçoivent un identifiant TMDB (`tmdbId`, `movie`/`tv`, saison, épisode) et renvoient des flux. Vega attend l'inverse : un catalogue, une recherche, une fiche, des épisodes, puis `getStream(link)`.

Le dépôt combine donc les deux :

- `providers/<value>.js` : bundles Nuvio d'origine, non modifiés (42 fichiers).
- `providers/nuvio/` : adaptateur Vega partagé.
  - `catalog.ts`, `posts.ts` : catalogue et recherche via l'API TMDB (tendances, populaires, mieux notés, animés, genres).
  - `meta.ts` : fiche du film ou de la série via TMDB, avec liens internes `nuvio://movie/<id>`, `nuvio://tv/<id>/season/<n>` et `nuvio://tv/<id>/season/<n>/episode/<p>`.
  - `episodes.ts` : liste des épisodes d'une saison via TMDB.
  - `stream.ts` : décode le lien, charge le bundle Nuvio, appelle `getStreams(tmdbId, mediaType, season, episode)`, puis convertit les flux (URL, type, qualité, en-têtes, sous-titres) au format Vega.
- `dist/<value>/` : modules compilés pour Vega (`catalog.js`, `posts.js`, `meta.js`, `stream.js`, `episodes.js`, et `settings.js` si le fournisseur Nuvio a des réglages). Chaque `stream.js` embarque son bundle Nuvio.

Les réglages Nuvio (`onSettings`) sont convertis en réglages Vega (`settings.js`). Les valeurs enregistrées dans Vega sont relues et exposées au bundle sous `globalThis.SCRAPER_SETTINGS`.

## État actuel

Les 42 fournisseurs sont activés dans `manifest.json` (`disabled: false`) et leurs modules `dist/` sont présents. 13 fournisseurs ont des réglages (`hasSettings: true`).

Le code a été vérifié dans un modèle du bac à sable Vega (chargement des 210 modules, catalogue/recherche/fiche/épisodes TMDB, et flux réels pour Coflix, Nakios, Movix, Anime-Sama et VoirAnime). Il n'a pas encore été testé dans l'application Vega elle-même.

Limites connues, héritées des sources Nuvio : certains sites bloquent les requêtes (Cloudflare/Turnstile) et renvoient 0 flux ; certains fournisseurs lents peuvent dépasser le délai de Vega (45 s).

## Build

```bash
npm install
npm run build                 # compile les 42 fournisseurs
npm run build -- coflix       # compile un seul fournisseur
```

Le script `scripts/build-providers.mjs` compile l'adaptateur avec esbuild, ajoute l'en-tête `// @vega-provider` / `// @vega-version`, embarque le bundle Nuvio dans `stream.js` et génère `settings.js` si besoin. Les fichiers de `dist/` doivent être commités : Vega les télécharge depuis le dépôt. Le workflow GitHub Actions `Build provider modules` reconstruit et commite `dist/` à chaque modification des sources.

## Test local

```bash
npm test
```

`scripts/test-providers.mjs` charge les modules compilés comme le fait le bac à sable Vega, vérifie les exports et les en-têtes de version, teste le catalogue, la recherche, la fiche et les épisodes TMDB, puis demande de vrais flux à quelques fournisseurs. Ce test ne remplace pas un essai dans l'application Vega.

## Validation

`.github/workflows/validate.yml` lance `node scripts/validate-manifest.mjs` (structure du manifeste, présence de `dist/` et des en-têtes de version pour les fournisseurs actifs) puis `node --check` sur les fichiers JavaScript.

## Licence

Les bundles Nuvio repris restent soumis à leur licence amont GPL-3.0 (voir `LICENSE`).
