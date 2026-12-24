import { ProviderContext, Stream, TextTracks } from "../types";
import { languageLabel, parseNuvioLink } from "./common";

type NuvioProvider = {
  getStreams?: (
    tmdbId: string,
    mediaType: string,
    season?: number | null,
    episode?: number | null,
  ) => Promise<unknown>;
};

declare function __loadNuvioProvider(
  vegaGlobals: Record<string, unknown>,
): NuvioProvider;

let nuvioGlobals: Record<string, unknown> | undefined;
let nuvioProvider: NuvioProvider | undefined;

function getProvider(settings: Record<string, unknown>): NuvioProvider {
  if (!nuvioProvider) {
    nuvioGlobals = {
      SCRAPER_SETTINGS: settings,
      TMDB_API_KEY: "8265bd1679663a7ea12ac168da84d2e8",
    };
    nuvioProvider = __loadNuvioProvider(nuvioGlobals);
  } else if (nuvioGlobals) {
    nuvioGlobals.SCRAPER_SETTINGS = settings;
  }
  return nuvioProvider;
}

async function readSettings(
  providerContext: ProviderContext,
): Promise<Record<string, unknown>> {
  const settings: Record<string, unknown> = {};
  try {
    const keys = await providerContext.kvStore.keys();
    await Promise.all(
      (Array.isArray(keys) ? keys : []).map(async (key) => {
        try {
          const value = await providerContext.kvStore.get(key);
          if (value !== undefined) settings[key] = value;
        } catch {
          // Ignore unreadable settings keys.
        }
      }),
    );
  } catch {
    // kvStore is optional in old Vega builds.
  }
  return settings;
}

const DEFAULT_STREAM_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36";

function sanitizeHeaders(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "object") continue;
    headers[String(key)] = String(value);
  }
  return Object.keys(headers).length > 0 ? headers : undefined;
}

// Some Nuvio streams only carry Referer (or nothing). Players and Vega's HLS
// downloader need a browser User-Agent for several CDNs; derive Origin from
// Referer when the provider did not set one.
function completeHeaders(raw: unknown): Record<string, string> | undefined {
  const headers = sanitizeHeaders(raw) || {};
  const findKey = (name: string) =>
    Object.keys(headers).find((key) => key.toLowerCase() === name);
  if (!findKey("user-agent")) headers["User-Agent"] = DEFAULT_STREAM_UA;
  const refererKey = findKey("referer");
  if (!findKey("origin") && refererKey) {
    try {
      headers["Origin"] = new URL(headers[refererKey]).origin;
    } catch {
      // Keep the provider headers when Referer is not a valid URL.
    }
  }
  return Object.keys(headers).length > 0 ? headers : undefined;
}

function normalizeType(rawType: unknown, url: string): string {
  const value = String(rawType || "").trim().toLowerCase();
  if (value === "hls" || value === "m3u8" || /\.m3u8(?:$|[?#])/i.test(url)) {
    return "m3u8";
  }
  if (value === "dash" || value === "mpd" || /\.mpd(?:$|[?#])/i.test(url)) {
    return "dash";
  }
  if (value === "mkv" || /\.mkv(?:$|[?#])/i.test(url)) return "mkv";
  if (value === "mp4" || /\.(mp4|webm)(?:$|[?#])/i.test(url)) return "mp4";
  return value || "mp4";
}

function mapSubtitles(raw: unknown): TextTracks {
  if (!Array.isArray(raw)) return [];
  const tracks: TextTracks = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const subtitle = entry as any;
    const uri = String(subtitle.url || subtitle.link || subtitle.uri || "").trim();
    if (!/^https?:\/\//i.test(uri)) continue;
    const language =
      String(subtitle.language || subtitle.lang || "fr").trim() || "fr";
    const title = String(
      subtitle.name || subtitle.title || language,
    ).trim();
    const lower = uri.toLowerCase();
    const type = lower.includes(".srt")
      ? "application/x-subrip"
      : lower.includes(".ttml") ||
          lower.includes(".dfxp") ||
          lower.includes(".xml")
        ? "application/ttml+xml"
        : "text/vtt";
    tracks.push({
      title,
      language,
      type: type as TextTracks[number]["type"],
      uri,
    });
  }
  return tracks;
}

export const getStream = async function ({
  link,
  signal,
  providerContext,
}: {
  link: string;
  type?: string;
  signal?: AbortSignal;
  providerContext: ProviderContext;
  isDownload?: boolean;
}): Promise<Stream[]> {
  const parsed = parseNuvioLink(link);
  if (!parsed) return [];

  let tmdbId: string;
  let mediaType: "movie" | "tv";
  let season: number | undefined;
  let episode: number | undefined;

  if (parsed.kind === "movie") {
    tmdbId = parsed.id;
    mediaType = "movie";
  } else if (parsed.kind === "episode") {
    tmdbId = parsed.id;
    mediaType = "tv";
    season = parsed.season;
    episode = parsed.episode;
  } else if (parsed.kind === "season") {
    tmdbId = parsed.id;
    mediaType = "tv";
    season = parsed.season;
    episode = 1;
  } else {
    tmdbId = parsed.id;
    mediaType = "tv";
    season = 1;
    episode = 1;
  }

  try {
    const settings = await readSettings(providerContext);
    const provider = getProvider(settings);
    if (!provider || typeof provider.getStreams !== "function") {
      console.warn("[Nuvio] provider has no getStreams export");
      return [];
    }

    const raw = await provider.getStreams(
      tmdbId,
      mediaType,
      season,
      episode,
    );
    if (!Array.isArray(raw)) return [];

    const streams: Stream[] = [];
    const seen = new Set<string>();

    for (const entry of raw) {
      if (!entry || typeof entry !== "object") continue;
      const item = entry as any;
      const url = String(item.url || item.link || "").trim();
      if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;
      seen.add(url);

      const headers = completeHeaders(item.headers);
      const quality =
        typeof item.quality === "string" && item.quality.trim()
          ? item.quality.trim()
          : undefined;
      const baseName = String(
        item.name || item.provider || item.title || "Nuvio",
      ).trim();
      const lang = languageLabel(item.language);
      const serverParts = [baseName || "Nuvio"];
      if (lang && !new RegExp(`\\b${lang}\\b`, "i").test(baseName)) {
        serverParts.push(lang);
      }

      const stream: Stream = {
        server: serverParts.join(" · "),
        link: url,
        type: normalizeType(item.type, url),
        ...(quality ? { quality } : {}),
        ...(headers ? { headers } : {}),
      };

      const subtitles = mapSubtitles(item.subtitles);
      if (subtitles.length > 0) stream.subtitles = subtitles;
      streams.push(stream);
    }

    return streams;
  } catch (error) {
    if (signal?.aborted) throw error;
    console.warn("[Nuvio] getStream failed:", error);
    return [];
  }
};
