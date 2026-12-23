// @vega-provider voiranime-homes
// @vega-version 0.3.2
var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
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
var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};

// providers/nuvio/meta.ts
var meta_exports = {};
__export(meta_exports, {
  getMeta: () => getMeta
});


// providers/nuvio/common.ts
var TMDB_API_KEY = "8265bd1679663a7ea12ac168da84d2e8";
var TMDB_API_BASE = "https://api.themoviedb.org/3";
var TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";
function movieLink(id) {
  return "nuvio://movie/" + String(id);
}
__name(movieLink, "movieLink");
function seasonLink(id, season) {
  return "nuvio://tv/" + String(id) + "/season/" + String(season);
}
__name(seasonLink, "seasonLink");
function parseNuvioLink(link) {
  const value = String(link || "").trim();
  let match = value.match(/^nuvio:\/\/movie\/(\d+)$/);
  if (match) return { kind: "movie", id: match[1] };
  match = value.match(/^nuvio:\/\/tv\/(\d+)$/);
  if (match) return { kind: "series", id: match[1] };
  match = value.match(/^nuvio:\/\/tv\/(\d+)\/season\/(\d+)\/episode\/(\d+)$/);
  if (match) {
    return {
      kind: "episode",
      id: match[1],
      season: Number(match[2]),
      episode: Number(match[3])
    };
  }
  match = value.match(/^nuvio:\/\/tv\/(\d+)\/season\/(\d+)$/);
  if (match) {
    return { kind: "season", id: match[1], season: Number(match[2]) };
  }
  return null;
}
__name(parseNuvioLink, "parseNuvioLink");
function imageUrl(path, size = "w500") {
  const value = String(path || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return TMDB_IMAGE_BASE + "/" + size + "/" + value.replace(/^\/+/, "");
}
__name(imageUrl, "imageUrl");
function tmdbGet(path, providerContext, signal) {
  return __async(this, null, function* () {
    const url = TMDB_API_BASE + path + (path.includes("?") ? "&" : "?") + "api_key=" + TMDB_API_KEY;
    const response = yield providerContext.axios.get(url, {
      timeout: 12e3,
      signal
    });
    return response.data;
  });
}
__name(tmdbGet, "tmdbGet");

// providers/nuvio/meta.ts
var getMeta = /* @__PURE__ */ __name(function(_0) {
  return __async(this, arguments, function* ({
    link,
    providerContext
  }) {
    var _a, _b;
    const parsed = parseNuvioLink(link);
    if (!parsed) {
      throw new Error("Nuvio: lien inconnu (" + String(link || "") + ")");
    }
    const isTv = parsed.kind !== "movie";
    const type = isTv ? "tv" : "movie";
    const id = parsed.id;
    const data = yield tmdbGet(
      `/${type}/${id}?language=fr-FR&append_to_response=external_ids,credits`,
      providerContext
    );
    const title = String((data == null ? void 0 : data.title) || (data == null ? void 0 : data.name) || "").trim();
    const poster = imageUrl(data == null ? void 0 : data.poster_path, "w500");
    const backdrop = imageUrl(data == null ? void 0 : data.backdrop_path, "original") || poster;
    const tags = Array.isArray(data == null ? void 0 : data.genres) ? data.genres.map((genre) => String((genre == null ? void 0 : genre.name) || "").trim()).filter(Boolean) : void 0;
    const cast = Array.isArray((_a = data == null ? void 0 : data.credits) == null ? void 0 : _a.cast) ? data.credits.cast.slice(0, 12).map((person) => String((person == null ? void 0 : person.name) || "").trim()).filter(Boolean) : void 0;
    const rating = typeof (data == null ? void 0 : data.vote_average) === "number" && data.vote_average > 0 ? data.vote_average.toFixed(1) : void 0;
    const imdbId = String(
      ((_b = data == null ? void 0 : data.external_ids) == null ? void 0 : _b.imdb_id) || (data == null ? void 0 : data.imdb_id) || ""
    ).trim();
    const linkList = [];
    if (!isTv) {
      linkList.push({
        title: "Film",
        directLinks: [
          {
            title: "Regarder",
            link: movieLink(id),
            type: "movie"
          }
        ]
      });
    } else {
      const seasons = Array.isArray(data == null ? void 0 : data.seasons) ? data.seasons.filter((season) => Number(season == null ? void 0 : season.season_number) > 0).sort(
        (a, b) => Number(a.season_number) - Number(b.season_number)
      ) : [];
      if (seasons.length === 0) {
        linkList.push({
          seasonNumber: 1,
          title: "Saison 1",
          episodesLink: seasonLink(id, 1)
        });
      } else {
        for (const season of seasons) {
          const seasonNumber = Number(season.season_number);
          linkList.push({
            seasonNumber,
            title: String(season.name || "Saison " + seasonNumber),
            episodesLink: seasonLink(id, seasonNumber)
          });
        }
      }
    }
    return __spreadProps(__spreadValues(__spreadValues(__spreadValues(__spreadProps(__spreadValues({
      title: title || "Titre " + id,
      image: backdrop || poster
    }, poster ? { poster } : {}), {
      synopsis: String((data == null ? void 0 : data.overview) || ""),
      imdbId,
      tmdbId: id,
      type: isTv ? "series" : "movie"
    }), tags && tags.length > 0 ? { tags } : {}), cast && cast.length > 0 ? { cast } : {}), rating ? { rating } : {}), {
      linkList,
      webUrl: `https://www.themoviedb.org/${type}/${id}`
    });
  });
}, "getMeta");
exports.getMeta = getMeta;
