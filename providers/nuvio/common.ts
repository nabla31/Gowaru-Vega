import { ProviderContext } from "../types";

export const TMDB_API_KEY = "8265bd1679663a7ea12ac168da84d2e8";
export const TMDB_API_BASE = "https://api.themoviedb.org/3";
export const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export type NuvioLink =
  | { kind: "movie"; id: string }
  | { kind: "series"; id: string }
  | { kind: "season"; id: string; season: number }
  | { kind: "episode"; id: string; season: number; episode: number };

export function movieLink(id: string | number): string {
  return "nuvio://movie/" + String(id);
}

export function seriesLink(id: string | number): string {
  return "nuvio://tv/" + String(id);
}

export function seasonLink(id: string | number, season: number): string {
  return "nuvio://tv/" + String(id) + "/season/" + String(season);
}

export function episodeLink(
  id: string | number,
  season: number,
  episode: number,
): string {
  return (
    "nuvio://tv/" +
    String(id) +
    "/season/" +
    String(season) +
    "/episode/" +
    String(episode)
  );
}

export function parseNuvioLink(link: string): NuvioLink | null {
  const value = String(link || "").trim();
  let match = value.match(/^nuvio:\/\/movie\/(\d+)$/);
  if (match) return { kind: "movie", id: match[1] };
  match = value.match(/^nuvio:\/\/tv\/(\d+)$/);
  if (match) return { kind: "series", id: match[1] };
  match = value.match(/^nuvio:\/\/tv\/(\d+)\/season\/(\d+)\/episode\/(\d+)$/);
  if (match) {
    return {
      kind: "episode",
      id: match[1],
      season: Number(match[2]),
      episode: Number(match[3]),
    };
  }
  match = value.match(/^nuvio:\/\/tv\/(\d+)\/season\/(\d+)$/);
  if (match) {
    return { kind: "season", id: match[1], season: Number(match[2]) };
  }
  return null;
}

export function imageUrl(path: unknown, size: string = "w500"): string {
  const value = String(path || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return (
    TMDB_IMAGE_BASE + "/" + size + "/" + value.replace(/^\/+/, "")
  );
}

export function yearOf(item: any): number | undefined {
  const raw = String(item?.release_date || item?.first_air_date || "").trim();
  const year = Number(raw.slice(0, 4));
  return Number.isFinite(year) && year > 1900 ? year : undefined;
}

export function languageLabel(raw: unknown): string {
  const value = String(raw || "").trim();
  const lower = value.toLowerCase();
  if (!lower) return "";
  if (lower === "fr" || lower === "fra" || lower === "french" || lower === "vf") {
    return "VF";
  }
  if (lower === "ja" || lower === "jpn" || lower === "jp" || lower === "vostfr") {
    return "VOSTFR";
  }
  if (lower === "en" || lower === "eng" || lower === "vo") {
    return "VO";
  }
  if (lower === "multi") return "MULTI";
  return value.toUpperCase();
}

export async function tmdbGet<T = any>(
  path: string,
  providerContext: ProviderContext,
  signal?: AbortSignal,
): Promise<T> {
  const url =
    TMDB_API_BASE +
    path +
    (path.includes("?") ? "&" : "?") +
    "api_key=" +
    TMDB_API_KEY;
  const response = await providerContext.axios.get(url, {
    timeout: 12000,
    signal,
  });
  return response.data as T;
}
