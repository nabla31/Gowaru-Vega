// Vega sandbox worker emulation for the provider-contract bench.
// Mirrors executeProvider() in vega-app/src/lib/sandbox/runtime/sandboxWorker.ts.
export const MOBILE_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
  "sec-ch-ua-mobile": "?1",
  "sec-ch-ua-platform": '"Android"',
};

export const handlerExports = new Set([
  "getPosts",
  "getSearchPosts",
  "getDetails",
  "getMetaData",
  "getStream",
  "getEpisodeLinks",
  "onSettingsAction",
]);

export function createAwaiter() {
  return function __awaiter(thisArg, args, _P, generator) {
    const g = generator.apply(thisArg, args);
    return new Promise((resolve, reject) => {
      const step = (method, arg) => {
        let result;
        try {
          result = g[method](arg);
        } catch (error) {
          reject(error);
          return;
        }
        if (result.done) resolve(result.value);
        else Promise.resolve(result.value).then((v) => step("next", v), (e) => step("throw", e));
      };
      step("next");
    });
  };
}

function createKvStore(seed = {}) {
  const store = new Map(Object.entries(seed));
  return {
    get: async (key) => store.get(key),
    set: async (key, value) => {
      store.set(key, value);
    },
    delete: async (key) => store.delete(key),
    keys: async () => Array.from(store.keys()),
    clear: async () => store.clear(),
  };
}

function createAxiosShim(fetchImpl, defaultHeaders = {}) {
  const parseData = async (response, responseType) => {
    if (responseType === "arraybuffer") return response.arrayBuffer();
    const text = await response.text();
    if (responseType === "text") return text;
    try {
      return text ? JSON.parse(text) : "";
    } catch {
      return text;
    }
  };
  const request = async (config = {}) => {
    let url = config.url || "";
    if (config.baseURL && !/^https?:/i.test(url)) {
      url = `${config.baseURL.replace(/\/+$/, "")}/${url.replace(/^\/+/, "")}`;
    }
    if (config.params) {
      const query = new URLSearchParams(config.params).toString();
      if (query) url += `${url.includes("?") ? "&" : "?"}${query}`;
    }
    let response;
    try {
      response = await fetchImpl(url, {
        method: (config.method || "GET").toUpperCase(),
        headers: { ...defaultHeaders, ...(config.headers || {}) },
        body: config.data,
        signal: config.signal,
        redirect: config.maxRedirects === 0 ? "manual" : "follow",
      });
    } catch (error) {
      throw new Error(error.message);
    }
    const data = await parseData(response, config.responseType);
    const headersObj = {};
    response.headers.forEach((value, key) => {
      headersObj[key] = value;
    });
    const result = {
      data,
      status: response.status,
      statusText: response.statusText,
      headers: headersObj,
      config,
      request: { url, responseURL: response.url },
    };
    const validateStatus =
      config.validateStatus || ((status) => status >= 200 && status < 300);
    if (!validateStatus(response.status)) {
      const error = new Error(`Request failed with status code ${response.status}`);
      error.isAxiosError = true;
      error.config = config;
      error.response = result;
      throw error;
    }
    return result;
  };
  const axios = (config) => request(config);
  axios.request = request;
  axios.get = (url, config = {}) => request({ ...config, url, method: "GET" });
  axios.post = (url, data, config = {}) =>
    request({ ...config, url, data, method: "POST" });
  axios.put = (url, data, config = {}) =>
    request({ ...config, url, data, method: "PUT" });
  axios.delete = (url, config = {}) => request({ ...config, url, method: "DELETE" });
  axios.defaults = { headers: { common: {} } };
  return axios;
}

function createSession(fetchLog, consoleLog) {
  const cookieJar = new Map();
  const cookieHeader = (url) => {
    try {
      const cookies = cookieJar.get(new URL(url).hostname);
      return cookies && cookies.size > 0
        ? Array.from(cookies.entries())
            .map(([k, v]) => `${k}=${v}`)
            .join("; ")
        : undefined;
    } catch {
      return undefined;
    }
  };
  const storeCookies = (url, response) => {
    let host;
    try {
      host = new URL(url).hostname;
    } catch {
      return;
    }
    const setCookies =
      typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : [];
    if (!cookieJar.has(host)) cookieJar.set(host, new Map());
    const jar = cookieJar.get(host);
    for (const line of setCookies) {
      const first = String(line).split(";")[0];
      const index = first.indexOf("=");
      if (index > 0) jar.set(first.slice(0, index).trim(), first.slice(index + 1).trim());
    }
  };
  const sandboxFetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : String(input?.url ?? input);
    const headers = {
      ...MOBILE_HEADERS,
      ...(input?.headers || {}),
      ...(init?.headers || {}),
    };
    const cookie = cookieHeader(url);
    if (cookie && !Object.keys(headers).some((k) => k.toLowerCase() === "cookie")) {
      headers.Cookie = cookie;
    }
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("timeout")), 30000);
    const entry = {
      url,
      method: (init?.method || input?.method || "GET").toUpperCase(),
      status: 0,
      bytes: 0,
      error: null,
      ms: 0,
    };
    try {
      const response = await fetch(url, {
        method: entry.method,
        headers,
        body: init?.body ?? input?.body,
        signal: init?.signal || controller.signal,
        redirect: init?.redirect === "manual" ? "manual" : "follow",
      });
      storeCookies(response.url || url, response);
      const buffer = Buffer.from(await response.arrayBuffer());
      entry.status = response.status;
      entry.bytes = buffer.length;
      entry.contentType = response.headers.get("content-type") || "";
      entry.finalUrl = response.url;
      entry.server = response.headers.get("server") || undefined;
      entry.cfMitigated = response.headers.get("cf-mitigated") || undefined;
      if (/text\/html/i.test(entry.contentType) || response.status >= 400) {
        entry.bodyPreview = buffer
          .toString("utf8", 0, Math.min(buffer.length, 500))
          .replace(/\s+/g, " ")
          .slice(0, 300);
      }
      const result = new Response(buffer, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
      Object.defineProperty(result, "url", { value: response.url });
      return result;
    } catch (error) {
      entry.error = controller.signal.aborted
        ? "timeout (30s)"
        : error?.cause?.code
          ? `${error.cause.code}: ${error.cause.message}`
          : error.message;
      throw error;
    } finally {
      clearTimeout(timer);
      entry.ms = Date.now() - startedAt;
      fetchLog.push(entry);
    }
  };
  const axios = createAxiosShim(sandboxFetch, MOBILE_HEADERS);
  const kvStore = createKvStore();
  const providerContext = Object.freeze({
    axios,
    cheerio: {},
    Crypto: {},
    commonHeaders: {},
    kvStore,
    getBaseUrl: async () => "",
    openWebView: async () => {
      throw new Error("openWebView not available in bench");
    },
    getCookies: async (url) => {
      const header = cookieHeader(url);
      const out = {};
      if (!header) return out;
      for (const part of header.split("; ")) {
        const index = part.indexOf("=");
        if (index > 0) out[part.slice(0, index)] = part.slice(index + 1);
      }
      return out;
    },
  });
  const relay = (level) => (...parts) =>
    consoleLog.push({ level, message: parts.join(" ") });
  const providerConsole = {
    log: relay("log"),
    debug: relay("debug"),
    info: relay("info"),
    warn: relay("warn"),
    error: relay("error"),
  };
  return { sandboxFetch, providerContext, providerConsole };
}

export async function executeProvider({
  moduleCode,
  exportName,
  args = {},
  fetchLog,
  consoleLog,
}) {
  const { sandboxFetch, providerContext, providerConsole } = createSession(
    fetchLog,
    consoleLog,
  );
  const exports = {};
  const module = { exports };
  const providerGlobal = {};
  const executeModule = new Function(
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
    "postMessage",
    "XMLHttpRequest",
    "WebSocket",
    "EventSource",
    "Worker",
    "SharedWorker",
    "BroadcastChannel",
    "indexedDB",
    "caches",
    "importScripts",
    `"use strict";\n${moduleCode}`,
  );
  executeModule(
    exports,
    module,
    () => ({}),
    providerConsole,
    Promise,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    sandboxFetch,
    createAwaiter(),
    providerGlobal,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
  );
  const moduleExports = module.exports;
  if (!exportName) {
    const resolved = {};
    for (const [key, value] of Object.entries(moduleExports)) {
      if (typeof value === "function" && !handlerExports.has(key)) {
        try {
          resolved[key] = await value({
            ...args,
            signal: new AbortController().signal,
            providerContext,
          });
        } catch {
          resolved[key] = value;
        }
      } else {
        resolved[key] = value;
      }
    }
    return resolved;
  }
  const providerFunction = moduleExports[exportName];
  if (typeof providerFunction !== "function") {
    throw new Error(`Provider module does not export ${exportName}`);
  }
  return providerFunction({
    ...args,
    signal: new AbortController().signal,
    providerContext,
  });
}

export function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    }),
  ]);
}
