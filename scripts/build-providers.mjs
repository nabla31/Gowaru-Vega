import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const providersDir = path.join(root, "providers");
const adapterDir = path.join(providersDir, "nuvio");
const distDir = path.join(root, "dist");
const modules = ["catalog", "posts", "meta", "stream", "episodes"];

const manifest = JSON.parse(
  fs.readFileSync(path.join(root, "manifest.json"), "utf8"),
);
const entries = manifest.filter((entry) => entry && entry.type !== "source");

const requested = process.argv.slice(2);
const selected = entries.filter(
  (entry) => requested.length === 0 || requested.includes(entry.value),
);

if (selected.length === 0) {
  console.error("No matching manifest entries to build.");
  process.exit(1);
}

function createHeader(entry) {
  if (
    !/^[A-Za-z0-9_.-]+$/.test(entry.value) ||
    !/^[A-Za-z0-9_.+-]+$/.test(entry.version)
  ) {
    throw new Error(`Invalid manifest value or version for "${entry.value}"`);
  }
  return `// @vega-provider ${entry.value}\n// @vega-version ${entry.version}\n`;
}

// The Vega sandbox evaluates each module with an `exports` object and no
// CommonJS `module`. Replace esbuild's module.exports wrapper with direct
// `exports.<name> = <local>` assignments, as the upstream vega-providers build does.
function toDirectExports(code) {
  const exportMatch = code.match(/__export\((\w+),\s*\{([^}]+)\}\);/);
  if (!exportMatch) return code;

  const assignments = exportMatch[2]
    .split(",")
    .map((item) => item.trim().match(/(\w+):\s*\(\)\s*=>\s*(\w+)/))
    .filter(Boolean)
    .map((match) => `exports.${match[1]} = ${match[2]};`)
    .join("\n");

  code = code.replace(/module\.exports\s*=\s*__toCommonJS\(\w+\);/g, "");
  code = code.replace(/0\s*&&\s*\(module\.exports\s*=\s*\{[^}]*\}\);?/g, "");
  if (!assignments) return code;
  return `${code.trimEnd()}\n${assignments}\n`;
}

async function compileAdapter(moduleName) {
  const entryPath = path.join(adapterDir, `${moduleName}.ts`);
  const result = await build({
    entryPoints: [entryPath],
    bundle: true,
    platform: "browser",
    format: "cjs",
    target: "es2015",
    write: false,
    minify: false,
    keepNames: true,
    treeShaking: true,
    outfile: `${moduleName}.js`,
  });

  let code = result.outputFiles[0].text;
  code = code.replace(/require\(['"]node:.*?['"]\)/g, "{}");
  return toDirectExports(code);
}

// Runs a Nuvio bundle with the functions the Nuvio app injects. Only
// initialization and onSettings() run here, so no network is needed.
function loadNuvioExports(source) {
  const sandbox = {
    module: { exports: {} },
    exports: {},
    console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
    Promise,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    fetch: async () => ({
      ok: false,
      status: 0,
      text: async () => "",
      json: async () => null,
    }),
    URL,
    URLSearchParams,
    AbortController,
    AbortSignal,
    TextDecoder,
    TextEncoder,
    atob,
    btoa,
  };
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  sandbox.window = sandbox;
  vm.runInNewContext(source, sandbox, { timeout: 5000 });
  return sandbox.module.exports || {};
}

function convertSettings(items) {
  const fields = [];
  if (!Array.isArray(items)) return fields;
  for (const item of items) {
    if (!item || typeof item !== "object" || !item.key) continue;
    if (!["text", "toggle", "select", "multiselect", "number"].includes(item.type)) {
      continue;
    }
    const field = {
      key: String(item.key),
      type: item.type,
      label: String(item.label || item.key),
    };
    if (item.description) field.description = String(item.description);
    if (item.placeholder) field.placeholder = String(item.placeholder);
    if (item.defaultValue !== undefined) field.defaultValue = item.defaultValue;
    if (item.type === "select" || item.type === "multiselect") {
      field.options = Array.isArray(item.options)
        ? item.options
            .filter((option) => option && option.value !== undefined)
            .map((option) => ({
              label: String(option.label || option.value),
              value: String(option.value),
            }))
        : [];
    }
    fields.push(field);
  }
  return fields;
}

async function createSettingsModule(source, entry, header) {
  let provider;
  try {
    provider = loadNuvioExports(source);
  } catch (error) {
    console.warn(`Could not initialize ${entry.value} for settings: ${error.message}`);
    return null;
  }
  if (typeof provider.onSettings !== "function") return null;
  let layout;
  try {
    layout = await provider.onSettings();
  } catch (error) {
    console.warn(`onSettings failed for ${entry.value}: ${error.message}`);
    return null;
  }
  const fields = convertSettings(layout);
  if (fields.length === 0) return null;
  return (
    header +
    `exports.getSettingsSchema = async function () {\n  return ${JSON.stringify(fields, null, 2)};\n};\n`
  );
}

// Nuvio's QuickJS runtime injects crypto-js as global CryptoJS and
// `require('crypto-js')`, and does not provide Node's `crypto` module or a
// permissive require(). Vega's sandbox provides neither CryptoJS nor a
// throwing require (its require returns {}), which makes feature detection
// pick the Node branch and fail later (e.g. MovieBox HMAC-MD5, AES fallbacks).
// Bundle real crypto-js so these providers get the same runtime they expect.
async function buildCryptoJsBundle() {
  const result = await build({
    stdin: {
      contents: 'module.exports = require("crypto-js");',
      resolveDir: root,
      loader: "js",
    },
    bundle: true,
    minify: true,
    platform: "browser",
    format: "iife",
    globalName: "__NuvioCryptoJS",
    target: "es2015",
    write: false,
  });
  return result.outputFiles[0].text.trim();
}

// The Nuvio bundle is evaluated inside the Vega sandbox module scope. A local
// `globalThis` receives the Vega kvStore settings as SCRAPER_SETTINGS, which is
// where the Nuvio providers read their user settings.
function wrapNuvioBundle(source, cryptoJsCode) {
  return (
    "function __loadNuvioProvider(__vegaGlobals) {\n" +
    cryptoJsCode +
    "\n  var CryptoJS = __NuvioCryptoJS;\n" +
    "  var globalThis = __vegaGlobals || {};\n" +
    "  var self = globalThis;\n" +
    "  var global = globalThis;\n" +
    "  var module = { exports: {} };\n" +
    "  var exports = module.exports;\n" +
    "  function require(id) {\n" +
    "    if (id === 'crypto-js') return CryptoJS;\n" +
    "    throw new Error('Module ' + id + ' is unavailable in the Vega sandbox');\n" +
    "  }\n" +
    source +
    "\n  return module.exports;\n" +
    "}\n"
  );
}

console.log(`Compiling Vega adapter modules...`);
const cryptoJsCode = await buildCryptoJsBundle();
console.log(`  crypto-js shim compiled (${cryptoJsCode.length} bytes)`);
const adapterCode = {};
for (const moduleName of modules) {
  adapterCode[moduleName] = await compileAdapter(moduleName);
  console.log(`  ${moduleName}.js compiled (${adapterCode[moduleName].length} bytes)`);
}

for (const entry of selected) {
  const bundlePath = path.join(providersDir, `${entry.value}.js`);
  if (!fs.existsSync(bundlePath)) {
    throw new Error(`Missing Nuvio bundle: ${bundlePath}`);
  }
  const source = fs.readFileSync(bundlePath, "utf8");
  const header = createHeader(entry);
  const outPath = path.join(distDir, entry.value);
  fs.mkdirSync(outPath, { recursive: true });

  for (const moduleName of modules) {
    const code =
      header +
      (moduleName === "stream" ? wrapNuvioBundle(source, cryptoJsCode) : "") +
      adapterCode[moduleName];
    fs.writeFileSync(path.join(outPath, `${moduleName}.js`), code);
  }

  const settingsPath = path.join(outPath, "settings.js");
  const settingsCode = await createSettingsModule(source, entry, header);
  if (settingsCode) {
    fs.writeFileSync(settingsPath, settingsCode);
  } else if (fs.existsSync(settingsPath)) {
    fs.rmSync(settingsPath, { force: true });
  }

  console.log(
    `Built ${entry.value}: ${modules.join(", ")}${settingsCode ? ", settings" : ""}`,
  );
}

console.log(`Built ${selected.length} provider(s).`);
