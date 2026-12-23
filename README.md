# Gowaru-Vega

Dépôt de transition visant à porter une sélection francophone issue de [Gowaru Nuvio Providers](https://github.com/Gowaru/gowaru-nuvio-providers) vers le format natif de Vega.

## Installation

URL du manifeste :
`https://raw.githubusercontent.com/nabla31/Gowaru-Vega/main/manifest.json`

## État actuel — important

Le manifeste a été converti au format Vega (tableau JSON avec `display_name`, `value`, `version`, `icon`, `type` et `disabled`). Les 24 entrées sont actuellement désactivées : leurs bundles présents dans `providers/*.js` sont des scrapers Nuvio et ne sont pas encore portés vers l'API native Vega.

**Ne pas activer les entrées pour l'instant.** Un portage fonctionnel nécessite des modules Vega dans `providers/<value>/` puis leur compilation dans `dist/<value>/` (`catalog`, `posts`, `meta`, `stream`, et éventuellement `episodes`/ `settings`). Le simple changement du manifeste ne convertit pas le code des scrapers.

## Sélection

24 sources francophones sont répertoriées : 11 films/séries et 13 animés. Elles restent désactivées jusqu'à leur portage et leurs tests dans Vega.

## Validation

GitHub Actions valide la structure native du manifeste Vega et la syntaxe des bundles historiques. Cela ne constitue pas un test de lecture ni une validation des modules natifs Vega.

## Licence

Les bundles repris restent soumis à leur licence amont GPL-3.0 (voir `LICENSE`).
