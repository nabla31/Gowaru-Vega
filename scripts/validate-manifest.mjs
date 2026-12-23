import fs from "node:fs";
import path from "node:path";
const m=JSON.parse(fs.readFileSync("manifest.json","utf8"));
if(!Array.isArray(m.scrapers)||!m.scrapers.length) throw Error("scrapers must be a non-empty array");
const ids=new Set();
for(const p of m.scrapers){
 for(const k of ["id","name","version","filename"]) if(typeof p[k]!=="string"||!p[k].trim()) throw Error("Missing "+k);
 if(ids.has(p.id)) throw Error("Duplicate id: "+p.id); ids.add(p.id);
 if(!Array.isArray(p.supportedTypes)||!p.supportedTypes.length) throw Error("Invalid supportedTypes: "+p.id);
 if(!Array.isArray(p.contentLanguage)||!p.contentLanguage.includes("fr")) throw Error("Not marked French: "+p.id);
 const f=path.resolve(p.filename); if(!f.startsWith(path.resolve("providers")+path.sep)||!fs.existsSync(f)) throw Error("Missing provider file: "+p.filename);
}
console.log("Validated "+m.scrapers.length+" providers.");
