// Shape checks and test cases aligned with vega-app ProviderManager/types.ts.
export const requiredModules = ["catalog", "posts", "meta", "stream"];
export const optionalModules = ["episodes", "settings"];

const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;
const isNuvioLink = (value) =>
  typeof value === "string" &&
  /^nuvio:\/\/(?:movie|tv)\/\d+(?:\/season\/\d+(?:\/episode\/\d+)?)?$/.test(value);

export function validateProviderModuleVersion(code, providerValue, version, fileName) {
  const prefix = code.slice(0, 512);
  const header =
    /^\uFEFF?\/\/ @vega-provider ([A-Za-z0-9_.-]+)\r?\n\/\/ @vega-version ([A-Za-z0-9_.+-]+)(?:\r?\n|$)/.exec(
      prefix,
    );
  if (!header) throw new Error(`${providerValue}/${fileName}: missing version header`);
  if (header[1] !== providerValue || header[2] !== version) {
    throw new Error(
      `${providerValue}/${fileName}: version header ${header[1]} v${header[2]} != ${providerValue} v${version}`,
    );
  }
}

export function validateCatalog(catalog, genres) {
  const checkList = (list, name) => {
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error(`${name} must be a non-empty array`);
    }
    for (const entry of list) {
      if (!entry || typeof entry !== "object") throw new Error(`${name} entry is not an object`);
      if (!isNonEmptyString(entry.title)) throw new Error(`${name} entry has no title`);
      if (typeof entry.filter !== "string") throw new Error(`${name} entry has no filter`);
    }
  };
  checkList(catalog, "catalog");
  checkList(genres, "genres");
}

export function validatePosts(posts, operation) {
  if (!Array.isArray(posts)) {
    throw new Error(`${operation} returned ${typeof posts}, expected array`);
  }
  for (const [index, post] of posts.slice(0, 5).entries()) {
    if (!post || typeof post !== "object") throw new Error(`${operation}[${index}] is not an object`);
    if (!isNonEmptyString(post.title)) throw new Error(`${operation}[${index}].title missing`);
    if (!isNuvioLink(post.link)) throw new Error(`${operation}[${index}].link invalid: ${post.link}`);
    if (post.type !== undefined && post.type !== "movie" && post.type !== "series") {
      throw new Error(`${operation}[${index}].type invalid: ${post.type}`);
    }
  }
  return posts.length;
}

export function validateMeta(info) {
  if (!info || typeof info !== "object") throw new Error("getMeta returned no object");
  if (!isNonEmptyString(info.title)) throw new Error("meta.title missing");
  if (info.type !== "movie" && info.type !== "series") {
    throw new Error(`meta.type invalid: ${info.type}`);
  }
  if (!Array.isArray(info.linkList) || info.linkList.length === 0) {
    throw new Error("meta.linkList empty");
  }
  for (const entry of info.linkList) {
    if (!isNonEmptyString(entry.title)) throw new Error("meta.linkList entry has no title");
    if (info.type === "series" && !isNuvioLink(entry.episodesLink)) {
      throw new Error(`meta.linkList episodesLink invalid: ${entry.episodesLink}`);
    }
    if (info.type === "movie") {
      const direct = entry.directLinks?.[0];
      if (!direct || !isNuvioLink(direct.link)) {
        throw new Error(`meta directLinks invalid: ${JSON.stringify(entry.directLinks)}`);
      }
    }
  }
}

export function validateEpisodes(episodes) {
  if (!Array.isArray(episodes)) throw new Error("getEpisodes returned non-array");
  if (episodes.length === 0) throw new Error("getEpisodes returned no episodes");
  const first = episodes[0];
  if (!isNonEmptyString(first.title)) throw new Error("episode title missing");
  if (!/^nuvio:\/\/tv\/\d+\/season\/\d+\/episode\/\d+$/.test(first.link || "")) {
    throw new Error(`episode link invalid: ${first.link}`);
  }
}

export function validateSettingsSchema(schema) {
  if (!Array.isArray(schema)) throw new Error("getSettingsSchema returned non-array");
  const allowedTypes = new Set(["text", "toggle", "select", "multiselect", "number", "button"]);
  for (const field of schema) {
    if (!field || typeof field !== "object") throw new Error("settings field is not an object");
    if (!isNonEmptyString(field.key)) throw new Error("settings field has no key");
    if (!allowedTypes.has(field.type)) {
      throw new Error(`settings field ${field.key} has invalid type ${field.type}`);
    }
    if (!isNonEmptyString(field.label)) throw new Error(`settings field ${field.key} has no label`);
    if (field.type === "select" || field.type === "multiselect") {
      if (!Array.isArray(field.options) || field.options.length === 0) {
        throw new Error(`settings field ${field.key} has no options`);
      }
      for (const option of field.options) {
        if (!option || typeof option.value !== "string" || typeof option.label !== "string") {
          throw new Error(`settings field ${field.key} has invalid option`);
        }
      }
    }
  }
  return schema.length;
}

export function validateStreams(streams) {
  if (!Array.isArray(streams)) throw new Error("getStream returned non-array");
  for (const [index, stream] of streams.entries()) {
    if (!stream || typeof stream !== "object") throw new Error(`stream[${index}] is not an object`);
    if (!isNonEmptyString(stream.server)) throw new Error(`stream[${index}].server missing`);
    if (!/^https?:\/\//i.test(stream.link || "")) {
      throw new Error(`stream[${index}].link invalid: ${stream.link}`);
    }
    if (!isNonEmptyString(stream.type)) throw new Error(`stream[${index}].type missing`);
    if (stream.headers !== undefined && (typeof stream.headers !== "object" || stream.headers === null)) {
      throw new Error(`stream[${index}].headers invalid`);
    }
    if (stream.subtitles !== undefined && !Array.isArray(stream.subtitles)) {
      throw new Error(`stream[${index}].subtitles invalid`);
    }
  }
  return streams.length;
}

export function getStreamCases(provider) {
  // One Piece has a 1.19 MB cinemeta payload, above the 1 MB safeFetch cap of
  // the Nuvio bundles, so it is only a fallback: Demon Slayer (76 KB) and
  // Frieren test the same path without hitting that upstream cap.
  if (provider.type === "anime") {
    return [
      { name: "demon-slayer-s1e1", link: "nuvio://tv/85937/season/1/episode/1", type: "series" },
      { name: "one-piece-s1e1", link: "nuvio://tv/37854/season/1/episode/1", type: "series" },
      { name: "frieren-s1e1", link: "nuvio://tv/209867/season/1/episode/1", type: "series" },
    ];
  }
  return [
    { name: "breaking-bad-s1e1", link: "nuvio://tv/1396/season/1/episode/1", type: "series" },
    { name: "fight-club-movie", link: "nuvio://movie/550", type: "movie" },
    { name: "squid-game-s1e1", link: "nuvio://tv/93405/season/1/episode/1", type: "series" },
  ];
}
