// Vega source resolution, manifest parsing and module downloading for the bench.
// Mirrors vega-app helpers.ts, providerSources.ts and ExtensionManager.
import fs from "node:fs";
import path from "node:path";
import { MOBILE_HEADERS } from "./sandbox.mjs";
import { optionalModules, requiredModules, validateProviderModuleVersion } from "./contract.mjs";

const GITHUB_HOST = "github.com";
const RAW_GITHUB_HOST = "raw.githubusercontent.com";

export const LIVE_SOURCES = {
  github: "https://github.com/nabla31/Gowaru-Vega",
  jsdelivr: "https://cdn.jsdelivr.net/gh/nabla31/Gowaru-Vega@main/manifest.json",
};

export function createProviderSource(input) {
  const url = new URL(input);
  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments[segments.length - 1] === "manifest.json") segments.pop();
  const joinBranch = (parts) =>
    parts.length > 0 ? decodeURIComponent(parts.join("/")) : "main";
  if (host === GITHUB_HOST) {
    const [author, repoName] = segments;
    let branch = "main";
    if (segments[2] === "tree" && segments.length > 3) branch = joinBranch(segments.slice(3));
    return {
      author,
      url: `https://${RAW_GITHUB_HOST}/${author}/${repoName}/refs/heads/${branch}`,
    };
  }
  if (host === RAW_GITHUB_HOST) {
    const [author, repoName] = segments;
    let branch = "main";
    if (segments[2] === "refs" && segments[3] === "heads" && segments.length > 4) {
      branch = joinBranch(segments.slice(4));
    }
    return {
      author,
      url: `https://${RAW_GITHUB_HOST}/${author}/${repoName}/refs/heads/${branch}`,
    };
  }
  const manifestFile =
    segments.length > 0 && /\.json$/i.test(segments[segments.length - 1])
      ? segments.pop()
      : "manifest.json";
  const folder = segments.length > 0 ? `/${segments.join("/")}` : "";
  const base = `${url.origin}${folder}`;
  return {
    author: `${url.host.toLowerCase()}${folder}`,
    url: base,
    manifestUrl: `${base}/${manifestFile}${url.search}`,
  };
}

const isManifestSourceMetadataEntry = (entry) => {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
  const hasProviderValue =
    typeof entry.value === "string" && entry.value.trim().length > 0;
  return (
    !hasProviderValue &&
    typeof entry.type === "string" &&
    entry.type.trim().toLowerCase() === "source"
  );
};

const extractManifestArrayItems = (entries) => {
  const items = [];
  let name;
  for (const entry of entries) {
    if (isManifestSourceMetadataEntry(entry)) {
      if (!name && typeof entry.name === "string" && entry.name.trim()) {
        name = entry.name.trim();
      }
      continue;
    }
    items.push(entry);
  }
  return { items, ...(name ? { name } : {}) };
};

export function parseManifestPayload(data) {
  if (Array.isArray(data)) return extractManifestArrayItems(data);
  if (data && typeof data === "object" && Array.isArray(data.providers)) {
    const { items, name: metaName } = extractManifestArrayItems(data.providers);
    const name =
      (typeof data.name === "string" && data.name.trim()) || metaName;
    return { items, ...(name ? { name } : {}) };
  }
  throw new Error("Invalid manifest format");
}

export function getProviderFilesUrl(sourceUrl, providerValue, providerPath) {
  const base = sourceUrl.replace(/\/+$/, "");
  if (typeof providerPath === "string" && providerPath.trim()) {
    const clean = providerPath.replace(/^\/+|\/+$/g, "");
    if (clean) return `${base}/${clean}`;
  }
  return `${base}/dist/${providerValue}`;
}

async function fetchTextLive(url) {
  const response = await fetch(url, {
    headers: {
      ...MOBILE_HEADERS,
      "Cache-Control": "no-cache, no-store, must-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
    redirect: "follow",
  });
  const buffer = Buffer.from(await response.arrayBuffer());
  return {
    status: response.status,
    contentType: response.headers.get("content-type") || "",
    bytes: buffer.length,
    text: buffer.toString("utf8"),
  };
}

export function mapManifestItems(payload, source) {
  const { items, name } = parseManifestPayload(payload);
  const providers = items.map((item) => ({
    value: item.value,
    display_name: item.display_name,
    disabled: item.disabled || false,
    adult: item.adult === true,
    source: { author: source.author, url: source.url },
    version: item.version,
    icon: item.icon || "",
    type: item.type || "global",
    hasSettings: Boolean(item.hasSettings),
    ...(item.path ? { path: item.path } : {}),
    installed: false,
  }));
  return { name, providers };
}

export async function loadPublishedManifest(sourceInput) {
  const source = createProviderSource(sourceInput);
  const manifestUrl =
    source.manifestUrl || `${source.url.replace(/\/+$/, "")}/manifest.json`;
  const manifestResponse = await fetchTextLive(manifestUrl);
  if (manifestResponse.status !== 200) {
    throw new Error(`Manifest ${manifestUrl} returned HTTP ${manifestResponse.status}`);
  }
  let payload;
  try {
    payload = JSON.parse(manifestResponse.text);
  } catch (error) {
    throw new Error(`Manifest is not valid JSON: ${error.message}`);
  }
  const { name, providers } = mapManifestItems(payload, source);
  return { source, name, manifestUrl, manifestResponse, providers };
}

export async function loadModules(source, provider) {
  const filesUrl = getProviderFilesUrl(source.url, provider.value, provider.path);
  const modules = {};
  const downloadErrors = [];
  for (const fileName of [...requiredModules, ...optionalModules]) {
    const url = `${filesUrl}/${fileName}.js?v=${encodeURIComponent(provider.version)}&t=${Date.now()}-0`;
    let result;
    try {
      result = await fetchTextLive(url);
    } catch (error) {
      downloadErrors.push({ fileName, url, error: error.message });
      continue;
    }
    const required = requiredModules.includes(fileName);
    if (result.status === 404 && !required) continue;
    if (result.status !== 200) {
      if (required || result.status !== 404) {
        downloadErrors.push({
          fileName,
          url,
          error: `HTTP ${result.status} (${result.contentType})`,
        });
      }
      continue;
    }
    try {
      validateProviderModuleVersion(result.text, provider.value, provider.version, fileName);
      modules[fileName] = result.text;
    } catch (error) {
      downloadErrors.push({ fileName, url, error: error.message });
    }
  }
  for (const fileName of requiredModules) {
    if (!modules[fileName]) {
      downloadErrors.push({ fileName, error: `missing required module ${fileName}.js` });
    }
  }
  return { modules, downloadErrors, filesUrl };
}

export function readLocalModules(repo, provider) {
  const modules = {};
  const downloadErrors = [];
  for (const fileName of [...requiredModules, ...optionalModules]) {
    const file = path.join(repo, "dist", provider.value, `${fileName}.js`);
    if (!fs.existsSync(file)) {
      if (requiredModules.includes(fileName)) {
        downloadErrors.push({ fileName, error: "missing local file" });
      }
      continue;
    }
    const code = fs.readFileSync(file, "utf8");
    try {
      validateProviderModuleVersion(code, provider.value, provider.version, fileName);
      modules[fileName] = code;
    } catch (error) {
      downloadErrors.push({ fileName, error: error.message });
    }
  }
  return { modules, downloadErrors };
}
