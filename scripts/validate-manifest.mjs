import fs from "node:fs";
const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
if (!Array.isArray(manifest) || manifest.length < 2) throw new Error("Vega manifest must be a non-empty JSON array with a source descriptor");
const source = manifest[0];
if (source.type !== "source" || typeof source.name !== "string" || typeof source.disabled !== "boolean") {
  throw new Error("First entry must be a Vega source descriptor: {type: source, name, disabled}");
}
const providers = manifest.slice(1);
const values = new Set();
for (const provider of providers) {
  for (const key of ["display_name", "value", "version", "type"]) {
    if (typeof provider[key] !== "string" || !provider[key].trim()) throw new Error("Missing or invalid " + key);
  }
  if (typeof provider.disabled !== "boolean") throw new Error("disabled must be boolean: " + provider.value);
  if (values.has(provider.value)) throw new Error("Duplicate value: " + provider.value);
  values.add(provider.value);
}
console.log("Validated Vega source descriptor and " + providers.length + " providers.");
