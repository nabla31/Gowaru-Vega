// @vega-provider mugiwarastream
// @vega-version 1.0.21
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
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

// providers/nuvio/episodes.ts
var episodes_exports = {};
__export(episodes_exports, {
  getEpisodes: () => getEpisodes
});


// providers/nuvio/common.ts
var TMDB_API_KEY = "8265bd1679663a7ea12ac168da84d2e8";
var TMDB_API_BASE = "https://api.themoviedb.org/3";
var TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";
function episodeLink(id, season, episode) {
  return "nuvio://tv/" + String(id) + "/season/" + String(season) + "/episode/" + String(episode);
}
__name(episodeLink, "episodeLink");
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

// providers/nuvio/episodes.ts
var getEpisodes = /* @__PURE__ */ __name(function(_0) {
  return __async(this, arguments, function* ({
    url,
    providerContext
  }) {
    const parsed = parseNuvioLink(url);
    if (!parsed || parsed.kind !== "season") return [];
    try {
      const data = yield tmdbGet(
        `/tv/${parsed.id}/season/${parsed.season}?language=fr-FR`,
        providerContext
      );
      const episodes = Array.isArray(data == null ? void 0 : data.episodes) ? data.episodes : [];
      return episodes.filter(
        (episode) => Number.isFinite(Number(episode == null ? void 0 : episode.episode_number)) && Number(episode.episode_number) > 0
      ).sort(
        (a, b) => Number(a.episode_number) - Number(b.episode_number)
      ).map((episode) => {
        const number = Number(episode.episode_number);
        const image = imageUrl(episode.still_path, "w500");
        return __spreadValues(__spreadValues({
          seasonNumber: parsed.season,
          episodeNumber: number,
          title: episode.name ? `${number}. ${String(episode.name)}` : `\xC9pisode ${number}`,
          link: episodeLink(parsed.id, parsed.season, number)
        }, episode.overview ? { description: String(episode.overview) } : {}), image ? { image } : {});
      });
    } catch (error) {
      console.warn("[Nuvio] getEpisodes failed:", error);
      return [];
    }
  });
}, "getEpisodes");
exports.getEpisodes = getEpisodes;
