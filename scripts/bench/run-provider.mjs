// Runs one provider through the Vega contract and the real stream test cases.
import { executeProvider, withTimeout } from "./sandbox.mjs";
import {
  getStreamCases,
  validateCatalog,
  validateEpisodes,
  validateMeta,
  validatePosts,
  validateSettingsSchema,
  validateStreams,
} from "./contract.mjs";
import { loadModules, readLocalModules } from "./source.mjs";

export async function runProvider({
  provider,
  loadedManifest,
  repo,
  sourceMode,
  callTimeoutMs,
  skipTmdb,
}) {
  const record = {
    value: provider.value,
    display_name: provider.display_name,
    version: provider.version,
    type: provider.type,
    hasSettings: provider.hasSettings,
    downloadErrors: [],
    contractErrors: [],
    contract: {},
    streams: {},
    fetchLog: [],
    consoleLog: [],
  };
  const loaded =
    sourceMode === "local"
      ? readLocalModules(repo, provider)
      : await loadModules(loadedManifest.source, provider);
  const modules = loaded.modules;
  record.downloadErrors = loaded.downloadErrors;
  if (loaded.filesUrl) record.filesUrl = loaded.filesUrl;
  if (record.downloadErrors.length > 0) return record;

  const invoke = async (moduleName, exportName, moduleArgs = {}, timeoutMs = callTimeoutMs) => {
    const freshFetch = [];
    const freshConsole = [];
    const result = await withTimeout(
      executeProvider({
        moduleCode: modules[moduleName],
        exportName,
        args: moduleArgs,
        fetchLog: freshFetch,
        consoleLog: freshConsole,
      }),
      timeoutMs,
      `${provider.value}/${moduleName}${exportName ? `:${exportName}` : ""}`,
    );
    record.fetchLog.push(...freshFetch.map((entry) => ({ module: moduleName, ...entry })));
    record.consoleLog.push(...freshConsole.map((entry) => ({ module: moduleName, ...entry })));
    return result;
  };

  // Vega invokes the catalog module with no exportName, then reads .catalog
  // and .genres (arrays or functions).
  try {
    const catalogExports = await invoke("catalog", undefined, {});
    let catalog = catalogExports?.catalog;
    if (typeof catalog === "function") catalog = await catalog();
    let genres = catalogExports?.genres;
    if (typeof genres === "function") genres = await genres();
    validateCatalog(catalog, genres);
    record.contract.catalog = { ok: true, catalog: catalog.length, genres: genres.length };
  } catch (error) {
    record.contract.catalog = { ok: false, error: error.message };
    record.contractErrors.push(`catalog: ${error.message}`);
  }

  let seasonUrl = "nuvio://tv/37854/season/1";
  if (!skipTmdb) {
    try {
      const posts = await invoke("posts", "getPosts", {
        filter: "trending",
        page: 1,
        providerValue: provider.value,
      });
      const count = validatePosts(posts, "getPosts");
      record.contract.getPosts = { ok: true, count, sample: posts[0]?.title, link: posts[0]?.link };
    } catch (error) {
      record.contract.getPosts = { ok: false, error: error.message };
      record.contractErrors.push(`getPosts: ${error.message}`);
    }
    try {
      const search = await invoke("posts", "getSearchPosts", {
        searchQuery: "One Piece",
        page: 1,
        providerValue: provider.value,
      });
      const count = validatePosts(search, "getSearchPosts");
      record.contract.getSearchPosts = {
        ok: true,
        count,
        foundOnePiece: search.some((post) => post.link === "nuvio://tv/37854"),
        sample: search[0]?.title,
      };
    } catch (error) {
      record.contract.getSearchPosts = { ok: false, error: error.message };
      record.contractErrors.push(`getSearchPosts: ${error.message}`);
    }
    try {
      const info = await invoke("meta", "getMeta", {
        link: "nuvio://tv/37854",
        provider: provider.value,
      });
      validateMeta(info);
      const firstSeason = info.linkList.find((entry) => entry.episodesLink);
      if (firstSeason) seasonUrl = firstSeason.episodesLink;
      record.contract.getMeta = {
        ok: true,
        title: info.title,
        type: info.type,
        seasons: info.linkList.length,
        firstLink:
          info.linkList[0]?.episodesLink || info.linkList[0]?.directLinks?.[0]?.link,
      };
    } catch (error) {
      record.contract.getMeta = { ok: false, error: error.message };
      record.contractErrors.push(`getMeta: ${error.message}`);
    }
    try {
      const episodes = await invoke("episodes", "getEpisodes", { url: seasonUrl });
      validateEpisodes(episodes);
      record.contract.getEpisodes = {
        ok: true,
        count: episodes.length,
        first: episodes[0]?.link,
      };
    } catch (error) {
      record.contract.getEpisodes = { ok: false, error: error.message };
      record.contractErrors.push(`getEpisodes: ${error.message}`);
    }
    try {
      const movieMeta = await invoke("meta", "getMeta", {
        link: "nuvio://movie/550",
        provider: provider.value,
      });
      validateMeta(movieMeta);
      record.contract.getMetaMovie = { ok: true, title: movieMeta.title, type: movieMeta.type };
    } catch (error) {
      record.contract.getMetaMovie = { ok: false, error: error.message };
      record.contractErrors.push(`getMeta(movie): ${error.message}`);
    }
  }

  if (provider.hasSettings) {
    if (!modules.settings) {
      record.contractErrors.push("hasSettings=true but settings.js missing");
    } else {
      try {
        const schema = await invoke("settings", "getSettingsSchema", {});
        record.contract.getSettingsSchema = { ok: true, fields: validateSettingsSchema(schema) };
      } catch (error) {
        record.contract.getSettingsSchema = { ok: false, error: error.message };
        record.contractErrors.push(`getSettingsSchema: ${error.message}`);
      }
    }
  }

  // Real stream resolution for one or two relevant test titles.
  let resolvedAny = false;
  for (const testCase of getStreamCases(provider)) {
    const startedAt = Date.now();
    const fetchStart = record.fetchLog.length;
    const consoleStart = record.consoleLog.length;
    try {
      const streams = await invoke(
        "stream",
        "getStream",
        { link: testCase.link, type: testCase.type, isDownload: false },
        Math.max(callTimeoutMs, 45000),
      );
      const count = validateStreams(streams);
      record.streams[testCase.name] = {
        ok: count > 0,
        count,
        ms: Date.now() - startedAt,
        sample: streams.slice(0, 3).map((stream) => ({
          server: stream.server,
          type: stream.type,
          quality: stream.quality,
          linkHost: (() => {
            try {
              return new URL(stream.link).hostname;
            } catch {
              return "invalid";
            }
          })(),
        })),
        error: count === 0 ? "0 stream returned" : undefined,
      };
      if (count > 0) {
        resolvedAny = true;
        break;
      }
    } catch (error) {
      record.streams[testCase.name] = {
        ok: false,
        count: 0,
        ms: Date.now() - startedAt,
        error: error.message,
      };
    }
    record.streams[testCase.name].fetch = record.fetchLog.slice(fetchStart);
    record.streams[testCase.name].logs = record.consoleLog.slice(consoleStart);
  }
  record.resolvedAnyStream = resolvedAny;
  return record;
}
