# Banc de test Vega (contrat réel)

`scripts/vega-bench.mjs` exécute le manifeste et les modules publiés dans le contrat de Vega 6.0.1 :

- résolution d'URL de source et chargement du manifeste comme `helpers.ts` / `ExtensionManager.fetchManifest` ;
- téléchargement des modules à l'URL exacte (`/dist/<value>/<file>.js?v=<version>&t=...`) avec contrôle du code HTTP et des en-têtes `@vega-provider` / `@vega-version` ;
- exécution des modules dans le modèle du worker Vega (`new Function`, mode strict, `globalThis`/`self` masqués, `require` qui renvoie `{}`, `exports`/`module`, `fetch` et `axios` via pont réseau, `kvStore` vide) ;
- contrôle des formes attendues par `ProviderManager` : `catalog`/`genres`, `getPosts`, `getSearchPosts`, `getMeta`, `getMetaMovie`, `getEpisodes`, `getStream`, `getSettingsSchema` ;
- demande de vrais flux pour des titres de test : Demon Slayer S1E1 puis One Piece S1E1 et Frieren S1E1 pour les fournisseurs `anime` ; Breaking Bad S1E1, Fight Club et Squid Game S1E1 pour les fournisseurs `global`.

```bash
npm run bench -- --source local
npm run bench -- --source github
npm run bench -- --source jsdelivr
npm run bench -- --source local --providers coflix,nakios
```

Le rapport JSON est écrit dans `/tmp/vega-bench-report.json` (option `--json`).

## Résultat du 23/12/2026 (modules locaux, avant publication)

- Manifeste : accepté par le parseur Vega, 42 fournisseurs, 0 erreur de schéma.
- Modules : 42/42 se téléchargent et se chargent, 42/42 respectent le contrat Vega (0 erreur de contrat).
- Flux réels résolus : 17/42 fournisseurs.

### Fournisseurs qui résolvent au moins un flux

`anime-sama`, `animevost-fr`, `coflix`, `flixvision`, `french-manga`, `movix`, `mugiwarastream`, `nakios`, `neko-sama`, `sekai`, `streamzo`, `voiranime`, `voiranime-be`, `voiranime-one`, `voiranime-rip`, `voirdrama`, `webflix`.

Titres utilisés : Demon Slayer S1E1 (anime), Breaking Bad S1E1, Fight Club (film) et Squid Game S1E1 (drame pour `voirdrama`).

### Échecs externes (25 fournisseurs, non comptés comme corrigés)

| Fournisseur | Cause externe constatée |
|---|---|
| `1jour1film` | Lecteur `free.finepulfe.xyz` : HTTP 403 sur le `master.m3u8` (SPlayer injouable). Recherche OK. |
| `anime-ultime` | `v5.anime-ultime.net` : HTTP 403 Forbidden (nginx) sur la recherche et les fiches. |
| `animesama-co` | `animesama.co` répond 200 mais la recherche renvoie le nouveau HTML `a.va-search-result` / `/catalogue/<slug>/` ; le bundle Nuvio cherche `a.asn-search-result` avec un id numérique → « Series not found ». |
| `animesultra` | `ww.animesultra.space/v2/api/graphql` : HTTP 403 Cloudflare « Just a moment... ». |
| `animevostfr` | `animevostfr.org` est devenu un domaine parqué (page de parking Namecheap, HTTP 200). |
| `animoflix` | `animoflix.to` : HTTP 403 sur les fiches anime (anti-bot). |
| `dulourd` | `www.dulourd.hair` : HTTP 403 Cloudflare « Just a moment... » sur la recherche. |
| `flemmix` | `flemmix.me` : HTTP 403 Cloudflare « Just a moment... » (sitemap et recherche). |
| `fluneo` | `myfluneo.eu` bloqué (HTTP 403) et lecteur `r.jina.ai` HTTP 403 ; cookie `cf_clearance` / lecteur web requis dans les réglages. |
| `french-anime` | `french-anime.com` : HTTP 403 Cloudflare « Just a moment... » ; le repli `coflix.gold` ne retient aucun candidat. |
| `voiranime-homes` | Recherche OK ; lecteurs `vidzy.live` et `lplaygo.com` rejetés (format embed changé / CDN 403 « tnmr »). |
| `animesite` | `animesite.fr` : HTTP 403 Cloudflare « Just a moment... ». |
| `frenchstream` | `fsvid.lol` : embed sans réponse (timeout 15 s du bundle, dépassement 45 s de Vega) ; aucun lecteur exploitable. |
| `jetanimes` | `on.jetanimes.com` et `jetanimes.com` : HTTP 403 Cloudflare « Just a moment... ». |
| `papadustream` | `papadustream.club` (et domaines alternatifs) : HTTP 403 Forbidden sur les playlists HLS `master.m3u8` (jeton/anti-leech). |
| `senanimes` | `senanimes.com/api/catalogue` : HTTP 403 (page de blocage HTML). |
| `vostfree` | `ipv4.vostfree.ws` : HTTP 403 Cloudflare « Just a moment... » (sitemap et recherche POST). |
| `aniverse` | `aniverse.fr/api/anime/search` : HTTP 403 Cloudflare « Just a moment... ». |
| `dessinanime` | `dessinanime.cc/sitemap.xml` : HTTP 403 Cloudflare ; cookie `cf_clearance` requis dans les réglages. |
| `franime` | `api.franime.fr` : HTTP 403 Cloudflare « Just a moment... » sur `anime-seasons`. |
| `fullanime` | `www.fullanime.fr` : HTTP 403 Cloudflare « Just a moment... ». |
| `moviebox` | CryptoJS corrigé (HMAC-MD5 fonctionne) ; l'API `api3-6.aoneroom.com` répond HTTP 403 `{"code":403,"reason":"FORBIDDEN","message":"Service not available in current region"}` depuis la VM de test. |
| `toonanime` | `v3.toonanimetv.com` : DNS `ENOTFOUND` (domaine mort). |
| `waveanime` | `waveanime.fr/api/series` : HTTP 403 Cloudflare « Just a moment... ». |
| `wookafr` | Pages 200 mais aucun lecteur embarqué trouvé (« No embed candidates on episode page » ; seul un embed YouTube est présent pour le film). |

Ces échecs viennent des sites sources ou de leur protection anti-bot, pas du format Vega. Un essai depuis un autre réseau (téléphone, IP résidentielle) peut débloquer les sites en Cloudflare ; les domaines parqués/morts (`animevostfr`, `toonanime`) et les API régionalement bloquées (`moviebox`) resteront indisponibles tant que l'amont ne change pas.

## Correction Vega associée

Les bundles Nuvio sont écrits pour le runtime QuickJS de Nuvio, qui injecte `CryptoJS` (crypto-js 4.2.0) et `require('crypto-js')`, sans module Node `crypto`. Le sandbox Vega fournit `require = () => ({})` et aucun `CryptoJS` : la détection de `require('crypto')` renvoyait un objet truthy et cassait les fournisseurs qui signent leurs requêtes (MovieBox : `createHmac is not a function`, puis `CryptoJS indisponible`). `scripts/build-providers.mjs` embarque maintenant crypto-js (minifié, 72 Ko) dans chaque `stream.js`, expose `CryptoJS` localement et fait lever `require()` pour tout module absent, comme QuickJS.
