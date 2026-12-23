// Local Vega-contract bench for the Gowaru-Vega provider repository.
//
// Follows Vega 6.0.1 code paths: source URL resolution, manifest fetch and
// parseManifestPayload, downloadProviderModules URLs and version checks,
// executeProvider sandboxWorker contract, ProviderManager shape checks, then
// real stream resolution for test titles through every provider.
//
// Usage:
//   node scripts/vega-bench.mjs --source local
//   node scripts/vega-bench.mjs --source github
//   node scripts/vega-bench.mjs --source jsdelivr
//   node scripts/vega-bench.mjs --source github --providers coflix,nakios
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LIVE_SOURCES, loadPublishedManifest, mapManifestItems } from "./bench/source.mjs";
import { runProvider } from "./bench/run-provider.mjs";
import { summarizeExternal } from "./bench/diagnostics.mjs";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const sourceMode = getArg("--source", "local");
const onlyValues = new Set(
  getArg("--providers", "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
);
const callTimeoutMs = Number(getArg("--timeout", "25000"));
const concurrency = Math.max(1, Number(getArg("--concurrency", "8")));
const reportPath = getArg("--json", "/tmp/vega-bench-report.json");
const skipTmdb = args.includes("--skip-tmdb");

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const index = nextIndex++;
      if (index >= items.length) return;
      results[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main() {
  let manifestData;
  if (sourceMode === "local") {
    const raw = JSON.parse(fs.readFileSync(path.join(repo, "manifest.json"), "utf8"));
    const source = { author: "local", url: repo };
    const { name, providers } = mapManifestItems(raw, source);
    manifestData = {
      source,
      name,
      manifestUrl: "local:manifest.json",
      providers,
      manifestResponse: {
        status: 200,
        contentType: "application/json (local)",
        bytes: Buffer.byteLength(JSON.stringify(raw)),
      },
    };
  } else {
    const sourceInput = LIVE_SOURCES[sourceMode];
    if (!sourceInput) throw new Error(`Unknown --source ${sourceMode}`);
    manifestData = await loadPublishedManifest(sourceInput);
  }

  const manifestErrors = [];
  const seenValues = new Set();
  const enabled = manifestData.providers.filter((provider) => !provider.disabled);
  for (const provider of manifestData.providers) {
    if (typeof provider.value !== "string" || !provider.value.trim()) {
      manifestErrors.push("entry without value");
    }
    if (seenValues.has(provider.value)) manifestErrors.push(`duplicate value ${provider.value}`);
    seenValues.add(provider.value);
    if (typeof provider.display_name !== "string" || !provider.display_name.trim()) {
      manifestErrors.push(`${provider.value}: missing display_name`);
    }
    if (typeof provider.version !== "string" || !provider.version.trim()) {
      manifestErrors.push(`${provider.value}: missing version`);
    }
    if (provider.type !== "global" && provider.type !== "anime") {
      manifestErrors.push(`${provider.value}: unexpected type ${provider.type}`);
    }
  }
  console.log(
    `Source: ${sourceMode} | manifest ${manifestData.manifestResponse.status} ${manifestData.manifestResponse.contentType || ""} | parsed ${manifestData.providers.length} providers (${enabled.length} enabled) | manifest name: ${manifestData.name || "-"}`,
  );
  console.log(`Manifest errors: ${manifestErrors.length === 0 ? "none" : manifestErrors.join("; ")}`);

  const targets = enabled.filter(
    (provider) => onlyValues.size === 0 || onlyValues.has(provider.value),
  );
  const results = [];
  await mapWithConcurrency(targets, concurrency, async (provider) => {
    const startedAt = Date.now();
    let record;
    try {
      record = await runProvider({
        provider,
        loadedManifest: manifestData,
        repo,
        sourceMode,
        callTimeoutMs,
        skipTmdb,
      });
    } catch (error) {
      record = {
        value: provider.value,
        display_name: provider.display_name,
        version: provider.version,
        type: provider.type,
        hasSettings: provider.hasSettings,
        downloadErrors: [],
        contractErrors: [`bench crashed: ${error.message}`],
        contract: {},
        streams: {},
        fetchLog: [],
        consoleLog: [],
        resolvedAnyStream: false,
      };
    }
    record.ms = Date.now() - startedAt;
    record.external = summarizeExternal(record);
    results.push(record);
    const contractOk = record.downloadErrors.length === 0 && record.contractErrors.length === 0;
    const streamSummary = Object.entries(record.streams)
      .map(([name, value]) => `${name}:${value.ok ? `${value.count} OK` : `FAIL(${value.error || "?"})`}`)
      .join(" | ");
    console.log(
      `[${contractOk ? "CONTRACT OK" : "CONTRACT FAIL"}][${record.resolvedAnyStream ? "STREAM OK" : "STREAM FAIL"}] ${provider.value} (${record.ms}ms) ${streamSummary}${contractOk ? "" : " | " + record.contractErrors.join("; ") + (record.downloadErrors.length ? " | " + record.downloadErrors.map((e) => `${e.fileName}: ${e.error}`).join("; ") : "")}`,
    );
  });

  results.sort((a, b) => a.value.localeCompare(b.value));
  const report = {
    generatedAt: new Date().toISOString(),
    sourceMode,
    manifest: {
      url: manifestData.manifestUrl,
      name: manifestData.name,
      parsed: manifestData.providers.length,
      enabled: enabled.length,
      errors: manifestErrors,
      http: manifestData.manifestResponse.status,
      contentType: manifestData.manifestResponse.contentType,
    },
    totals: {
      providers: results.length,
      downloaded: results.filter((r) => r.downloadErrors.length === 0).length,
      contractOk: results.filter(
        (r) => r.downloadErrors.length === 0 && r.contractErrors.length === 0,
      ).length,
      streamsResolved: results.filter((r) => r.resolvedAnyStream).length,
      streamsFailed: results.filter((r) => !r.resolvedAnyStream).length,
    },
    results,
  };
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log("\n=== SUMMARY ===");
  console.log(JSON.stringify(report.totals, null, 2));
  for (const result of results) {
    if (result.resolvedAnyStream && result.contractErrors.length === 0 && result.downloadErrors.length === 0) continue;
    const streams = Object.entries(result.streams)
      .map(([name, value]) => `${name}=${value.ok ? `${value.count} flux` : value.error}`)
      .join("; ");
    console.log(
      `- ${result.value}: ${result.downloadErrors.length ? "TELECHARGEMENT: " + result.downloadErrors.map((e) => `${e.fileName} ${e.error}`).join(", ") : "modules OK"}; contrat: ${result.contractErrors.length ? result.contractErrors.join(", ") : "OK"}; flux: ${streams || "aucun test"}; cause externe probable: ${result.external.category}; fetch: ${JSON.stringify(result.external.statusCounts)}; hôtes: ${result.external.hosts.join(", ")}${result.external.fetchFailures.length ? "; échecs: " + result.external.fetchFailures.slice(0, 3).join(" | ") : ""}`,
    );
  }
  console.log(`\nRapport JSON: ${reportPath}`);
}

main().catch((error) => {
  console.error("BENCH ERROR:", error);
  process.exit(1);
});
