import fs from "node:fs";
const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
if (!Array.isArray(manifest) || manifest.length === 0) throw new Error("Vega manifest must be a non-empty JSON array");
const values = new Set();
for (const provider of manifest) {
  for (const key of ["display_name", "value", "version", "type"]) {
    if (typeof provider[key] !== "string" || !provider[key].trim()) throw new Error("Missing or invalid " + key);
  }
  if (!["global", "anime", "english", "india", "italy"].includes(provider.type)) throw new Error("Invalid type: " + provider.type);
  if (typeof provider.disabled !== "boolean") throw new Error("disabled must be boolean: " + provider.value);
  if (values.has(provider.value)) throw new Error("Duplicate value: " + provider.value);
  values.add(provider.value);
}
console.log("Validated " + manifest.length + " Vega manifest entries.");
