// @vega-provider mugiwarastream
// @vega-version 1.0.21
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// providers/nuvio/catalog.ts
var catalog_exports = {};
__export(catalog_exports, {
  catalog: () => catalog,
  genres: () => genres
});

var catalog = [
  { title: "Tendances", filter: "trending" },
  { title: "Films populaires", filter: "movie_popular" },
  { title: "S\xE9ries populaires", filter: "tv_popular" },
  { title: "Films les mieux not\xE9s", filter: "movie_top" },
  { title: "S\xE9ries les mieux not\xE9es", filter: "tv_top" },
  { title: "Anim\xE9s populaires", filter: "anime_popular" },
  { title: "Films d'animation", filter: "movie_animation" }
];
var genres = [
  { title: "Action", filter: "genre_movie_28" },
  { title: "Aventure", filter: "genre_movie_12" },
  { title: "Animation", filter: "genre_movie_16" },
  { title: "Com\xE9die", filter: "genre_movie_35" },
  { title: "Crime", filter: "genre_movie_80" },
  { title: "Documentaire", filter: "genre_movie_99" },
  { title: "Drame", filter: "genre_movie_18" },
  { title: "Fantastique", filter: "genre_movie_14" },
  { title: "Horreur", filter: "genre_movie_27" },
  { title: "Romance", filter: "genre_movie_10749" },
  { title: "Science-fiction", filter: "genre_movie_878" },
  { title: "Thriller", filter: "genre_movie_53" },
  { title: "Guerre", filter: "genre_movie_10752" },
  { title: "Western", filter: "genre_movie_37" }
];
exports.catalog = catalog;
exports.genres = genres;
