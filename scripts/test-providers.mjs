import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const quietConsole = {
  log() {},
  warn() {},
  error() {},
  info() {},
  debug() {},
};

const awaiter = (thisArg, args, gen) => {
  const g = gen.apply(thisArg, args);
  return new Promise((resolve, reject) => {
    const step = (value) => {
      try {
        const result = g.next(value);
        if (result.done) resolve(result.value);
        else Promise.resolve(result.value).then(step, reject);
      } catch (error) {
        reject(error);
      }
    };
    step();
  });
};

const sandboxFetch = (input, init) => fetch(input, init);

const axios = {
  get: async (url, config = {}) => {
    const response = await fetch(url, {
      signal: config.signal,
      headers: config.headers,
    });
    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return {
      data,
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      config,
    };
  },
};

function createContext(initialKv = {}) {
  const store = new Map(Object.entries(initialKv));
  const kvStore = {
    get: async (key) => store.get(key),
    set: async (key, value) => {
      store.set(key, value);
    },
    delete: async (key) => store.delete(key),
    keys: async () => Array.from(store.keys()),
    clear: async () => store.clear(),
  };
  return {
    axios,
    cheerio: {},
    commonHeaders: {},
    kvStore,
    openWebView: async () => {
      throw new Error("not used");
    },
    getCookies: async () => ({}),
  };
}

async function loadModule(providerValue, moduleName) {
  const file = path.join(repo, "dist", providerValue, `${moduleName}.js`);
  const code = fs.readFileSync(file, "utf8");
  const exportsObject = {};
  const moduleObject = { exports: exportsObject };
  const providerGlobal = {};
  const fn = new Function(
    "exports",
    "module",
    "require",
    "console",
    "Promise",
    "setTimeout",
    "clearTimeout",
    "setInterval",
    "clearInterval",
    "fetch",
    "__awaiter",
    "providerGlobal",
    "globalThis",
    "self",
    '"use strict";\n' + code,
  );
  fn(
    exportsObject,
    moduleObject,
    () => ({}),
    quietConsole,
    Promise,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    sandboxFetch,
    awaiter,
    providerGlobal,
    undefined,
    undefined,
  );
  return moduleObject.exports;
}

const manifest = JSON.parse(
  fs.readFileSync(path.join(repo, "manifest.json"), "utf8"),
).slice(1);

let failureCount = 0;
const check = (condition, message) => {
  if (!condition) {
    failureCount += 1;
    console.log("FAIL:", message);
  }
};

const expectedExports = {
  catalog: ["catalog", "genres"],
  posts: ["getPosts", "getSearchPosts"],
  meta: ["getMeta"],
  stream: ["getStream"],
  episodes: ["getEpisodes"],
};

console.log("1. Loading all packaged modules in the Vega sandbox model...");
for (const provider of manifest) {
  const dir = path.join(repo, "dist", provider.value);
  for (const [moduleName, names] of Object.entries(expectedExports)) {
    const file = path.join(dir, `${moduleName}.js`);
    check(fs.existsSync(file), `${provider.value}: missing ${moduleName}.js`);
    if (!fs.existsSync(file)) continue;
    const code = fs.readFileSync(file, "utf8");
    const header = code.split("\n");
    check(
      header[0] === `// @vega-provider ${provider.value}` &&
        header[1] === `// @vega-version ${provider.version}`,
      `${provider.value}/${moduleName}: bad version header`,
    );
    try {
      const exportsObject = await loadModule(provider.value, moduleName);
      for (const name of names) {
        check(
          exportsObject[name] !== undefined,
          `${provider.value}/${moduleName}: missing export ${name}`,
        );
      }
    } catch (error) {
      check(false, `${provider.value}/${moduleName}: load error ${error.message}`);
    }
  }
  const settingsFile = path.join(dir, "settings.js");
  if (fs.existsSync(settingsFile)) {
    const settingsModule = await loadModule(provider.value, "settings");
    const schema = await settingsModule.getSettingsSchema();
    check(Array.isArray(schema), `${provider.value}: settings schema is not an array`);
  }
}
console.log(`   Loaded ${manifest.length} providers, failures: ${failureCount}`);

console.log("2. TMDB catalog, search, meta and episodes (coflix adapter)...");
const context = createContext();
const signal = new AbortController().signal;
const catalog = await loadModule("coflix", "catalog");
check(catalog.catalog.length > 0, "catalog is empty");
check(catalog.genres.length > 0, "genres is empty");

const postsModule = await loadModule("coflix", "posts");
const posts = await postsModule.getPosts({
  filter: "trending",
  page: 1,
  providerValue: "coflix",
  signal,
  providerContext: context,
});
check(posts.length > 0, "getPosts(trending) returned no posts");
console.log("   trending posts:", posts.length, "first:", posts[0]?.title, posts[0]?.link);

const search = await postsModule.getSearchPosts({
  searchQuery: "Breaking Bad",
  page: 1,
  providerValue: "coflix",
  signal,
  providerContext: context,
});
check(search.length > 0, "getSearchPosts returned no posts");
const breakingBad = search.find((p) => p.link === "nuvio://tv/1396");
check(Boolean(breakingBad), "search did not find Breaking Bad (nuvio://tv/1396)");
console.log("   search results:", search.length, "first:", search[0]?.title, search[0]?.link);

const metaModule = await loadModule("coflix", "meta");
const info = await metaModule.getMeta({
  link: "nuvio://tv/1396",
  provider: "coflix",
  providerContext: context,
});
check(info.title === "Breaking Bad", `unexpected title: ${info.title}`);
check(info.type === "series", `unexpected type: ${info.type}`);
check(info.linkList.length > 0, "meta linkList is empty");
console.log("   meta:", info.title, "| seasons:", info.linkList.length, "| imdb:", info.imdbId);

const episodesModule = await loadModule("coflix", "episodes");
const seasonLink = info.linkList[0].episodesLink;
const episodes = await episodesModule.getEpisodes({
  url: seasonLink,
  providerContext: context,
});
check(episodes.length > 0, "getEpisodes returned no episodes");
check(
  episodes[0]?.link === "nuvio://tv/1396/season/1/episode/1",
  `unexpected first episode link: ${episodes[0]?.link}`,
);
console.log("   episodes:", episodes.length, "first:", episodes[0]?.title, episodes[0]?.link);

console.log("3. Real streams through the packaged adapter...");
const streamCases = [
  { provider: "coflix", link: episodes[0].link, type: "series" },
  { provider: "nakios", link: "nuvio://tv/1396/season/1/episode/1", type: "series" },
  { provider: "movix", link: "nuvio://tv/1396/season/1/episode/1", type: "series" },
  { provider: "anime-sama", link: "nuvio://tv/37854/season/1/episode/1", type: "series" },
  { provider: "voiranime", link: "nuvio://tv/37854/season/1/episode/1", type: "series" },
];
for (const testCase of streamCases) {
  const startedAt = Date.now();
  const streamModule = await loadModule(testCase.provider, "stream");
  try {
    const streams = await streamModule.getStream({
      link: testCase.link,
      type: testCase.type,
      isDownload: false,
      providerContext: createContext(),
    });
    const valid = streams.every(
      (stream) =>
        typeof stream.server === "string" &&
        typeof stream.link === "string" &&
        /^https?:\/\//.test(stream.link) &&
        typeof stream.type === "string",
    );
    check(streams.length > 0, `${testCase.provider}: no stream returned`);
    check(valid, `${testCase.provider}: invalid Vega stream shape`);
    console.log(
      `   ${testCase.provider}: ${streams.length} stream(s) in ${Date.now() - startedAt}ms`,
      streams[0]
        ? `| ${streams[0].server} | ${streams[0].quality || "-"} | ${streams[0].type}`
        : "",
    );
  } catch (error) {
    check(false, `${testCase.provider}: stream error ${error.message}`);
  }
}

console.log(failureCount === 0 ? "ALL CHECKS PASSED" : `FAILURES: ${failureCount}`);
process.exit(failureCount === 0 ? 0 : 1);
