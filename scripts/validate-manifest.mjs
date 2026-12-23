import fs from "node:fs";
const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
if (!Array.isArray(manifest) || manifest.length < 2) throw new Error("Vega manifest must be a non-empty JSON array with a source descriptor");
const source = manifest[0];
if (source.type !== "source" || typeof source.name !== "string" || typeof source.disabled !== "boolean") {
  throw new Error("First entry must be a Vega source descriptor: {type: source, name, disabled}");
}
const providers = manifest.slice(1);
const values = new Set();
const requiredFiles = ["catalog", "posts", "meta", "stream"];
for (const provider of providers) {
  for (const key of ["display_name", "value", "version", "type"]) {
    if (typeof provider[key] !== "string" || !provider[key].trim()) throw new Error("Missing or invalid " + key);
  }
  if (typeof provider.disabled !== "boolean") throw new Error("disabled must be boolean: " + provider.value);
  if (values.has(provider.value)) throw new Error("Duplicate value: " + provider.value);
  values.add(provider.value);

  if (!provider.disabled) {
    const dir = "dist/" + provider.value;
    for (const file of requiredFiles) {
      if (!fs.existsSync(dir + "/" + file + ".js")) {
        throw new Error("Enabled provider " + provider.value + " is missing " + dir + "/" + file + ".js");
      }
    }
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".js"))) {
      const code = fs.readFileSync(dir + "/" + file, "utf8");
      const header = "// @vega-provider " + provider.value + "\n// @vega-version " + provider.version + "\n";
      if (!code.startsWith(header)) {
        throw new Error("Bad module version header: " + dir + "/" + file);
      }
    }
  }
}
console.log("Validated Vega source descriptor, " + providers.length + " providers and enabled dist modules.");
