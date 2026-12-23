# Gowaru-Vega

Portage des 42 fournisseurs français de [Gowaru Nuvio Providers](https://github.com/Gowaru/gowaru-nuvio-providers) vers le format natif de Vega.

## Installation dans Vega 6.0.1

URL de source recommandée à ajouter dans Vega (jsDelivr sur ce même dépôt, `manifest.json` en `application/json` et modules en `application/javascript`) :

`https://cdn.jsdelivr.net/gh/nabla31/Gowaru-Vega@main/manifest.json`

URL du dépôt GitHub (fonctionne aussi ; GitHub raw sert les `.js` en `text/plain`) :

`https://github.com/nabla31/Gowaru-Vega`

URL directe du manifeste GitHub :

`https://raw.githubusercontent.com/nabla31/Gowaru-Vega/refs/heads/main/manifest.json`

N'utilisez pas `https://raw.githubusercontent.com/nabla31/Gowaru-Vega/main/manifest.json` : Vega 6.0.1 refuse cette URL avec le message « Invalid source ».

### Si l'installation affiche 404 ou si l'ancienne source est en cache

1. Dans Vega : `Settings` → `Providers`.
2. Supprimez l'ancienne source `nabla31` (menu de la source) puis relancez la source (icône actualiser en haut à droite).
3. Ajoutez la source avec l'URL jsDelivr ci-dessus, puis actualisez.
4. Appuyez sur `Install` sur le fournisseur voulu.

Pour forcer jsDelivr à relire `main`, ouvrir `https://purge.jsdelivr.net/gh/nabla31/Gowaru-Vega@main/manifest.json` dans un navigateur.

## Comment ça fonctionne

Les fournisseurs Nuvio ne savent pas parcourir un catalogue : ils reçoivent un identifiant TMDB (`tmdbId`, `movie`/`tv`, saison, épisode) et renvoient des flux. Vega attend l'inverse : un catalogue, une recherche, une fiche, des épisodes, puis `getStream(link)`.

Le dépôt combine donc les deux :

- `providers/<value>.js` : bundles Nuvio d'origine, non modifiés (42 fichiers).
- `providers/nuvio/` : adaptateur Vega partagé.
  - `catalog.ts`, `posts.ts` : catalogue et recherche via l'API TMDB (tendances, populaires, mieux notés, animés, genres).
  - `meta.ts` : fiche du film ou de la série via TMDB, avec liens internes `nuvio://movie/<id>`, `nuvio://tv/<id>/season/<n>` et `nuvio://tv/<id>/season/<n>/episode/<p>`.
  - `episodes.ts` : liste des épisodes d'une saison via TMDB.
  - `stream.ts` : décode le lien, charge le bundle Nuvio, appelle `getStreams(tmdbId, mediaType, season, episode)`, puis convertit les flux (URL, type, qualité, en-têtes, sous-titres) au format Vega.
- `dist/<value>/` : modules compilés pour Vega (`catalog.js`, `posts.js`, `meta.js`, `stream.js`, `episodes.js`, et `settings.js` si le fournisseur Nuvio a des réglages). Chaque `stream.js` embarque son bundle Nuvio et le shim `crypto-js` attendu par le runtime QuickJS de Nuvio (`CryptoJS` global et `require('crypto-js')`).

Les réglages Nuvio (`onSettings`) sont convertis en réglages Vega (`settings.js`). Les valeurs enregistrées dans Vega sont relues et exposées au bundle sous `globalThis.SCRAPER_SETTINGS`.

## État actuel

Les 42 fournisseurs sont activés dans `manifest.json` (`disabled: false`) et leurs modules `dist/` sont présents. 13 fournisseurs ont des réglages (`hasSettings: true`).

Le banc de contrat Vega (`npm run bench`) charge les 42 fournisseurs dans le modèle du worker Vega, vérifie toutes les méthodes et formes attendues par `ProviderManager` (42/42 OK), puis demande de vrais flux. 17 fournisseurs résolvent au moins un flux ; les 25 autres échouent pour des causes externes documentées dans [BENCH.md](BENCH.md) (Cloudflare/403, domaine parqué ou mort, API régionalement bloquée, balisage de site changé). Il n'a pas encore été testé dans l'application Vega elle-même.

Limites connues, héritées des sources Nuvio : certains sites bloquent les requêtes (Cloudflare/Turnstile) et renvoient 0 flux ; certains fournisseurs lents peuvent dépasser le délai de Vega (45 s).

## Build

```bash
npm install
npm run build                 # compile les 42 fournisseurs
npm run build -- coflix       # compile un seul fournisseur
```

Le script `scripts/build-providers.mjs` compile l'adaptateur avec esbuild, ajoute l'en-tête `// @vega-provider` / `// @vega-version`, embarque le bundle Nuvio dans `stream.js` et génère `settings.js` si besoin. Les fichiers de `dist/` doivent être commités : Vega les télécharge depuis le dépôt.

## Test local

```bash
npm test
```

`scripts/test-providers.mjs` charge les modules compilés comme le fait le bac à sable Vega, vérifie les exports et les en-têtes de version, teste le catalogue, la recherche, la fiche et les épisodes TMDB, puis demande de vrais flux à quelques fournisseurs. Ce test ne remplace pas un essai dans l'application Vega.

Pour reproduire le parcours d'installation de Vega (manifeste puis les 6 fichiers de chaque fournisseur à l'URL exacte, avec en-têtes mobiles) :

```bash
node scripts/verify-install.mjs https://cdn.jsdelivr.net/gh/nabla31/Gowaru-Vega@main/manifest.json
node scripts/verify-install.mjs https://github.com/nabla31/Gowaru-Vega
```

## Banc de contrat Vega

```bash
npm run bench -- --source local
npm run bench -- --source github
npm run bench -- --source jsdelivr
```

`scripts/vega-bench.mjs` reproduit le chargeur Vega (résolution de source, `parseManifestPayload`, URLs et en-têtes de version des modules, exécution `executeProvider` du worker avec `globalThis`/`self` masqués et `require = () => ({})`, contrôle des formes `ProviderManager`), puis exécute `getStream` sur des titres de test réels. Voir [BENCH.md](BENCH.md) pour le résultat détaillé et la liste des échecs externes.

## Validation

`.github/workflows/validate.yml` lance `node scripts/validate-manifest.mjs` (structure du manifeste, présence de `dist/` et des en-têtes de version pour les fournisseurs actifs) puis `node --check` sur les fichiers JavaScript.

## Licence

Les bundles Nuvio repris restent soumis à leur licence amont GPL-3.0 (voir `LICENSE`).
