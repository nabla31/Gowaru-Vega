// @vega-provider voiranime-homes
// @vega-version 0.3.2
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

// providers/nuvio/posts.ts
var posts_exports = {};
__export(posts_exports, {
  getPosts: () => getPosts,
  getSearchPosts: () => getSearchPosts
});


// providers/nuvio/common.ts
var TMDB_API_KEY = "8265bd1679663a7ea12ac168da84d2e8";
var TMDB_API_BASE = "https://api.themoviedb.org/3";
var TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";
function movieLink(id) {
  return "nuvio://movie/" + String(id);
}
__name(movieLink, "movieLink");
function seriesLink(id) {
  return "nuvio://tv/" + String(id);
}
__name(seriesLink, "seriesLink");
function imageUrl(path, size = "w500") {
  const value = String(path || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return TMDB_IMAGE_BASE + "/" + size + "/" + value.replace(/^\/+/, "");
}
__name(imageUrl, "imageUrl");
function yearOf(item) {
  const raw = String((item == null ? void 0 : item.release_date) || (item == null ? void 0 : item.first_air_date) || "").trim();
  const year = Number(raw.slice(0, 4));
  return Number.isFinite(year) && year > 1900 ? year : void 0;
}
__name(yearOf, "yearOf");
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

// providers/nuvio/posts.ts
function resolveFilter(filter, page) {
  const safePage = Math.max(1, Number(page) || 1);
  const value = String(filter || "").trim();
  const query = `language=fr-FR&page=${safePage}`;
  if (value === "movie_popular") {
    return { path: `/movie/popular?${query}`, fallbackType: "movie" };
  }
  if (value === "tv_popular") {
    return { path: `/tv/popular?${query}`, fallbackType: "tv" };
  }
  if (value === "movie_top") {
    return { path: `/movie/top_rated?${query}`, fallbackType: "movie" };
  }
  if (value === "tv_top") {
    return { path: `/tv/top_rated?${query}`, fallbackType: "tv" };
  }
  if (value === "anime_popular") {
    return {
      path: `/discover/tv?${query}&with_genres=16&with_original_language=ja&sort_by=popularity.desc`,
      fallbackType: "tv"
    };
  }
  if (value === "movie_animation") {
    return {
      path: `/discover/movie?${query}&with_genres=16&sort_by=popularity.desc`,
      fallbackType: "movie"
    };
  }
  const genre = value.match(/^genre_movie_(\d+)$/);
  if (genre) {
    return {
      path: `/discover/movie?${query}&with_genres=${genre[1]}&sort_by=popularity.desc`,
      fallbackType: "movie"
    };
  }
  return { path: `/trending/all/week?${query}` };
}
__name(resolveFilter, "resolveFilter");
function toPost(item, fallbackType) {
  if (!item || typeof item !== "object") return null;
  if (item.adult === true) return null;
  const mediaType = item.media_type === "movie" || item.media_type === "tv" ? item.media_type : fallbackType;
  if (!mediaType) return null;
  if (item.id === void 0 || item.id === null) return null;
  const title = String(
    item.title || item.name || item.original_title || item.original_name || ""
  ).trim();
  if (!title) return null;
  const isTv = mediaType === "tv";
  const image = imageUrl(item.poster_path, "w500");
  const background = imageUrl(item.backdrop_path, "w780");
  const year = yearOf(item);
  const rating = typeof item.vote_average === "number" && item.vote_average > 0 ? Math.round(item.vote_average * 10) / 10 : void 0;
  return __spreadValues(__spreadValues(__spreadValues(__spreadValues({
    title,
    link: isTv ? seriesLink(item.id) : movieLink(item.id),
    image: image || background,
    type: isTv ? "series" : "movie"
  }, year ? { year } : {}), rating !== void 0 ? { rating } : {}), item.overview ? { description: String(item.overview) } : {}), background ? { background } : {});
}
__name(toPost, "toPost");
var getPosts = /* @__PURE__ */ __name(function(_0) {
  return __async(this, arguments, function* ({
    filter,
    page = 1,
    signal,
    providerContext
  }) {
    try {
      const source = resolveFilter(filter, page);
      const data = yield tmdbGet(source.path, providerContext, signal);
      const results = Array.isArray(data == null ? void 0 : data.results) ? data.results : [];
      return results.map((item) => toPost(item, source.fallbackType)).filter(Boolean);
    } catch (error) {
      if (signal == null ? void 0 : signal.aborted) throw error;
      console.warn("[Nuvio] getPosts failed:", error);
      return [];
    }
  });
}, "getPosts");
var getSearchPosts = /* @__PURE__ */ __name(function(_0) {
  return __async(this, arguments, function* ({
    searchQuery,
    page = 1,
    signal,
    providerContext
  }) {
    const query = String(searchQuery || "").trim();
    if (!query) return [];
    try {
      const safePage = Math.max(1, Number(page) || 1);
      const data = yield tmdbGet(
        `/search/multi?language=fr-FR&page=${safePage}&include_adult=false&query=${encodeURIComponent(query)}`,
        providerContext,
        signal
      );
      const results = Array.isArray(data == null ? void 0 : data.results) ? data.results : [];
      return results.filter((item) => (item == null ? void 0 : item.media_type) === "movie" || (item == null ? void 0 : item.media_type) === "tv").map((item) => toPost(item)).filter(Boolean);
    } catch (error) {
      if (signal == null ? void 0 : signal.aborted) throw error;
      console.warn("[Nuvio] search failed:", error);
      return [];
    }
  });
}, "getSearchPosts");
exports.getPosts = getPosts;
exports.getSearchPosts = getSearchPosts;
