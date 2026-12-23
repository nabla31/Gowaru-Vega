// Classifies stream failures from fetch logs/console output; external site
// problems stay distinct from Vega-contract or bench errors.
export function summarizeExternal(record) {
  const failures = [];
  for (const entry of record.fetchLog) {
    if (entry.error) failures.push(`${entry.url}: ${entry.error}`);
    else if (entry.status >= 400) failures.push(`${entry.url}: HTTP ${entry.status}`);
  }
  const logs = record.consoleLog
    .filter((entry) => entry.level === "warn" || entry.level === "error")
    .map((entry) => entry.message);
  const uniqueFailures = [...new Set(failures)].slice(0, 8);
  const uniqueLogs = [...new Set(logs)].slice(0, 8);
  const bodies = record.fetchLog
    .filter((entry) => entry.error || entry.status >= 400 || entry.bodyPreview)
    .map((entry) => `${entry.status} ${entry.bodyPreview || ""}`)
    .join("\n")
    .slice(0, 20000);
  let category = "unknown";
  const joined = `${[...uniqueFailures, ...uniqueLogs].join("\n")}\n${bodies}`.toLowerCase();
  if (/enotfound|eai_again|nxdomain|getaddrinfo/.test(joined)) category = "dns-error";
  else if (/service not available in current region|not available in (your|current) (country|region)/.test(joined)) category = "region-blocked";
  else if (/namecheap|parked domain|lander\.parity\.domains|domain is for sale/.test(joined)) category = "parked-domain";
  else if (/econnrefused|econnreset|etimedout|timed out|aborted|timeout \(30s\)/.test(joined)) category = "timeout-or-connection";
  else if (/cloudflare|just a moment|cf-mitigated|challenge-platform|turnstile|captcha|attention required|checking your browser/.test(joined)) category = "anti-bot";
  else if (/403/.test(joined)) category = "http-403";
  else if (/404|410/.test(joined)) category = "http-404-410";
  else if (/50[0-9]/.test(joined)) category = "http-5xx";
  else if (/no stream|0 stream|aucun résultat|not found|no embed|rejeté|resolve failed|non direct/.test(joined)) category = "no-playable-stream";
  else if (/cinemeta.*truncated|response truncated/.test(joined)) category = "upstream-response-cap";
  const hosts = [...new Set(record.fetchLog.map((entry) => {
    try {
      return new URL(entry.url).hostname;
    } catch {
      return "invalid";
    }
  }))].slice(0, 12);
  const statusCounts = record.fetchLog.reduce((acc, entry) => {
    const key = entry.error ? "error" : String(entry.status);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  return {
    category,
    fetchFailures: uniqueFailures,
    logs: uniqueLogs,
    fetchCount: record.fetchLog.length,
    hosts,
    statusCounts,
  };
}
