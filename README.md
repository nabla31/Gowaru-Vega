# Gowaru-Vega

Sélection francophone issue de [Gowaru Nuvio Providers](https://github.com/Gowaru/gowaru-nuvio-providers).

## Installation

Si votre version de Vega accepte le format de dépôt Nuvio, ajoutez :

`https://raw.githubusercontent.com/nabla31/Gowaru-Vega/main/manifest.json`

## Providers inclus

**Films et séries :** 1jour1film, Coflix, Flemmix, Frenchstream, Movix, Nakios, Papadustream, StreamZo, Webflix, Wookafr, MovieBox.

**Animés :** Anime-Sama, AnimesUltra, AnimeVOSTFR, AnimoFlix, Aniverse, French-Anime, French-Manga, Jetanimes, Neko-Sama, VoirAnime, VoirAnime (Anisama), Vostfree, AnimeSite.

Les providers désactivés ou explicitement signalés comme non résolvables dans le manifeste amont sont exclus. Les bundles sont repris sans modification fonctionnelle. La disponibilité des sites et des flux peut changer ; les tests CI ne garantissent pas la lecture effective des flux.

## Tests automatisés

GitHub Actions valide le JSON, les champs obligatoires, les IDs uniques, les fichiers référencés et la syntaxe JavaScript.

## Compatibilité et licence

Le schéma et les bundles viennent du projet Gowaru Nuvio Providers. La compatibilité Vega dépend de la prise en charge du même format/runtime et reste à confirmer dans l'application. Les fichiers repris restent soumis à la GPL-3.0 (voir LICENSE).
