// Reproduces Vega 6.0.1's provider-source and install flow against a published
// repository: resolve source URL, fetch and parse manifest.json, then download
// every provider module at the exact URL Vega builds, with mobile-like headers.
//
// Usage: node scripts/verify-install.mjs [source URL]
import fs from "node:fs";

const input = process.argv[2] || "https://github.com/nabla31/Gowaru-Vega";

const RAW_GITHUB_HOST = "raw.githubusercontent.com";
const GITHUB_HOST = "github.com";
const KNOWN_HOSTS = [RAW_GITHUB_HOST, GITHUB_HOST, "codeberg.org", "bitbucket.org", "gitlab.com"];

const hostOf = (url) => url.hostname.toLowerCase().replace(/^www\./, "");
const getPathSegments = (url) => {
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments[segments.length - 1] === "manifest.json") segments.pop();
  return segments;
};
const joinBranch = (segments) => (segments.length > 0 ? decodeURIComponent(segments.join("/")) : "main");

function buildRawUrl({ author, repo, branch }) {
  return `https://${RAW_GITHUB_HOST}/${author}/${repo}/refs/heads/${branch}`;
}

function createProviderSource(value) {
  const url = new URL(value);
  if (hostOf(url) === GITHUB_HOST) {
    const segments = getPathSegments(url);
    if (segments.length < 2) throw new Error("Unsupported GitHub URL");
    let branch = "main";
    if (segments[2] === "tree" && segments.length > 3) branch = joinBranch(segments.slice(3));
    return { author: segments[0], url: buildRawUrl({ author: segments[0], repo: segments[1], branch }) };
  }
  if (hostOf(url) === RAW_GITHUB_HOST) {
    const segments = getPathSegments(url);
    if (segments.length < 4) throw new Error("Invalid provider source URL");
    const author = segments[0];
    const repo = segments[1];
    let branch = "main";
    if (segments[2] === "refs" && segments[3] === "heads" && segments.length > 4) {
      branch = joinBranch(segments.slice(4));
    }
    return { author, url: buildRawUrl({ author, repo, branch }) };
  }
  if (KNOWN_HOSTS.includes(hostOf(url))) throw new Error("Unsupported URL for this host");
  const segments = url.pathname.split("/").filter(Boolean);
  const manifestFile = segments.length > 0 && /\.json$/i.test(segments[segments.length - 1]) ? segments.pop() : "manifest.json";
  const folder = segments.length > 0 ? `/${segments.join("/")}` : "";
  const base = `${url.origin}${folder}`;
  return { author: `${url.host.toLowerCase()}${folder}`, url: base, manifestUrl: `${base}/${manifestFile}${url.search}` };
}

const MOBILE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  Accept: "*/*",
  "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
};
const FETCH_HEADERS = {
  ...MOBILE_HEADERS,
  "Cache-Control": "no-cache, no-store, must-revalidate",
  Pragma: "no-cache",
  Expires: "0",
};

function validateProviderModuleVersion(code, providerValue, version, fileName) {
  const prefix = code.slice(0, 512);
  const header = /^\uFEFF?\/\/ @vega-provider ([A-Za-z0-9_.-]+)\r?\n\/\/ @vega-version ([A-Za-z0-9_.+-]+)(?:\r?\n|$)/.exec(prefix);
  if (!header) {
    if (/@vega-(?:provider|version)\b/.test(prefix)) return `invalid version header (${fileName})`;
    return `missing version header (${fileName})`;
  }
  if (header[1] !== providerValue || header[2] !== version) {
    return `wrong version header: ${header[1]} v${header[2]}, expected ${providerValue} v${version} (${fileName})`;
  }
  return null;
}

async function fetchText(url) {
  const response = await fetch(url, { headers: FETCH_HEADERS, redirect: "follow" });
  const buffer = Buffer.from(await response.arrayBuffer());
  const text = buffer.toString("utf8");
  return {
    status: response.status,
    contentType: response.headers.get("content-type") || "",
    finalUrl: response.url,
    bytes: buffer.length,
    text,
  };
}

async function main() {
  console.log("Source input:", input);
  const source = createProviderSource(input);
  console.log("Resolved source:", JSON.stringify(source));
  const manifestUrl = source.manifestUrl || `${source.url.replace(/\/+$/, "")}/manifest.json`;
  const manifestResponse = await fetchText(manifestUrl);
  console.log(
    "Manifest:",
    manifestResponse.status,
    manifestResponse.contentType,
    manifestResponse.bytes + " bytes",
    "->",
    manifestResponse.finalUrl,
  );
  if (manifestResponse.status !== 200) throw new Error(`Manifest HTTP ${manifestResponse.status}`);
  let manifest;
  try {
    manifest = JSON.parse(manifestResponse.text);
  } catch (error) {
    throw new Error(`Manifest is not valid JSON: ${error.message}`);
  }
  if (!Array.isArray(manifest)) throw new Error("Manifest is not a Vega array");
  const entries = manifest.filter((entry) => !(entry && entry.type === "source" && !entry.value));
  const providers = entries.filter((entry) => entry && entry.value);
  console.log(`Manifest OK: ${providers.length} providers, first bytes: ${JSON.stringify(manifestResponse.text.slice(0, 70))}`);

  const requiredFiles = ["catalog", "posts", "meta", "stream"];
  const optionalFiles = ["episodes", "settings"];
  const failures = [];
  const base = source.url.replace(/\/+$/, "");

  for (const provider of providers) {
    const filesUrl = `${base}/dist/${provider.value}`;
    const results = [];
    for (const fileName of [...requiredFiles, ...optionalFiles]) {
      const url = `${filesUrl}/${fileName}.js?v=${encodeURIComponent(provider.version)}&t=${Date.now()}-0`;
      let result;
      try {
        result = await fetchText(url);
      } catch (error) {
        failures.push(`${provider.value}/${fileName}: network error ${error.message}`);
        results.push(`${fileName}:ERR`);
        continue;
      }
      const required = requiredFiles.includes(fileName);
      if (result.status === 404 && !required) {
        results.push(`${fileName}:404(optional)`);
        continue;
      }
      const problems = [];
      if (result.status !== 200) problems.push(`HTTP ${result.status}`);
      if (result.bytes === 0) problems.push("empty body");
      if (result.status === 200) {
        const headerProblem = validateProviderModuleVersion(result.text, provider.value, provider.version, fileName);
        if (headerProblem) problems.push(headerProblem);
      }
      if (problems.length > 0) {
        failures.push(`${provider.value}/${fileName}: ${problems.join("; ")} | ${result.contentType} | ${result.bytes}B | starts ${JSON.stringify(result.text.slice(0, 60))}`);
        results.push(`${fileName}:FAIL`);
      } else {
        results.push(`${fileName}:200 ${result.contentType.split(";")[0]} ${result.bytes}B`);
      }
    }
    console.log(`${provider.value}: ${results.join(" | ")}`);
  }

  console.log(`\nChecked ${providers.length} providers against ${base}/dist/<value>/`);
  if (failures.length > 0) {
    console.log(`FAILURES (${failures.length}):`);
    for (const failure of failures) console.log("  " + failure);
    process.exit(1);
  }
  console.log("ALL PROVIDER MODULES DOWNLOADED WITH HTTP 200 AND VALID VERSION HEADERS");
}

main().catch((error) => {
  console.error("ERROR:", error.message);
  process.exit(1);
});
