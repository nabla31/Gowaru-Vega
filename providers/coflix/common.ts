import { EpisodeLink, Post, ProviderContext } from "../types";

const SITE_CANDIDATES = ["https://coflix.gold", "https://coflix.wiki"];
const CACHE_KEY = "coflixBaseUrl";
const REQUEST_TIMEOUT = 12000;

export const coflixHeaders = (baseUrl: string, context: ProviderContext) => ({
  ...context.commonHeaders,
  "User-Agent":
    context.commonHeaders?.["User-Agent"] ||
    context.commonHeaders?.["user-agent"] ||
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/json, text/javascript, */*; q=0.01",
  "Accept-Language": "fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7",
  Referer: baseUrl + "/",
});

export const coflixAjaxHeaders = (baseUrl: string, context: ProviderContext) => ({
  ...coflixHeaders(baseUrl, context),
  Accept: "application/json, text/javascript, */*; q=0.01",
  "X-Requested-With": "XMLHttpRequest",
});

function readJson(value: any): any {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/**
 * Coflix rotates between these domains. This uses only domains and the JSON
 * probe documented in the Nuvio provider's current http.js.
 */
export async function resolveCoflixBase(
  providerContext: ProviderContext,
  signal?: AbortSignal,
): Promise<string> {
  const cached = await providerContext.kvStore.get<string>(CACHE_KEY).catch(() => undefined);
  const candidates = [
    ...(cached && SITE_CANDIDATES.includes(cached) ? [cached] : []),
    ...SITE_CANDIDATES.filter((candidate) => candidate !== cached),
  ];

  for (const baseUrl of candidates) {
    if (signal?.aborted) throw new Error("Coflix request aborted");
    try {
      const response = await providerContext.axios.get(
        baseUrl + "/ajax/search/suggest?keyword=test",
        {
          signal,
          timeout: 8000,
          headers: coflixAjaxHeaders(baseUrl, providerContext),
        },
      );
      const data = readJson(response.data);
      if (response.status >= 200 && response.status < 300 && data && typeof data.html === "string") {
        await providerContext.kvStore.set(CACHE_KEY, baseUrl).catch(() => undefined);
        return baseUrl;
      }
    } catch {
      // Try the next known domain. No guessed domains are added here.
    }
  }

  throw new Error("Aucun domaine Coflix connu ne répond à l'API AJAX.");
}

export async function coflixGetJson(
  path: string,
  providerContext: ProviderContext,
  signal?: AbortSignal,
): Promise<any> {
  const baseUrl = await resolveCoflixBase(providerContext, signal);
  const response = await providerContext.axios.get(baseUrl + path, {
    signal,
    timeout: REQUEST_TIMEOUT,
    headers: coflixAjaxHeaders(baseUrl, providerContext),
  });
  return { baseUrl, data: readJson(response.data) };
}

export async function coflixGetHtml(
  path: string,
  providerContext: ProviderContext,
  signal?: AbortSignal,
): Promise<{ baseUrl: string; html: string }> {
  const baseUrl = await resolveCoflixBase(providerContext, signal);
  const response = await providerContext.axios.get(baseUrl + path, {
    signal,
    timeout: REQUEST_TIMEOUT,
    headers: coflixHeaders(baseUrl, providerContext),
  });
  return { baseUrl, html: String(response.data || "") };
}

export function coflixSlugFromLink(link: string): string {
  const match = String(link || "").match(/\/film\/([^/?#]+)/i);
  if (match?.[1]) return match[1];
  return String(link || "").replace(/^\/+|\/+$/g, "").replace(/^film\//i, "");
}

export function coflixLanguage(slug: string): "fr" | "ja" {
  return /-vostfr$/i.test(slug) ? "ja" : "fr";
}

export function coflixEpisodeRows(html: string): Array<{ number: number; id: string }> {
  const rows: Array<{ number: number; id: string }> = [];
  const pattern = /data-num="(\d+)"[^>]*data-id="(\d+)"|data-id="(\d+)"[^>]*data-num="(\d+)"/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    const number = Number(match[1] || match[4]);
    const id = String(match[2] || match[3] || "");
    if (number > 0 && /^\d+$/.test(id) && !rows.some((row) => row.number === number)) {
      rows.push({ number, id });
    }
  }
  return rows.sort((a, b) => a.number - b.number);
}

export async function coflixGetMovieRecord(
  slug: string,
  providerContext: ProviderContext,
  signal?: AbortSignal,
): Promise<{ baseUrl: string; html: string; movieId: string; firstEpisodeId: string }> {
  const { baseUrl, html } = await coflixGetHtml(
    "/film/" + encodeURIComponent(slug) + "/",
    providerContext,
    signal,
  );
  const idMatch =
    html.match(/id=["']watch-page["'][\s\S]{0,250}?data-id=["'](\d+)/i) ||
    html.match(/data-id=["'](\d+)/i);
  const episodeMatch =
    html.match(/data-ep-name=["'](\d+)/i) ||
    html.match(/episode_play\s*=\s*\{\s*id\s*:\s*["'](\d+)/i) ||
    html.match(/\/ep-(\d+)/i);
  return {
    baseUrl,
    html,
    movieId: idMatch?.[1] || "",
    firstEpisodeId: episodeMatch?.[1] || "",
  };
}

export function coflixParsePosts(
  html: string,
  baseUrl: string,
  providerContext: ProviderContext,
): Post[] {
  const $ = providerContext.cheerio.load(html);
  const posts: Post[] = [];
  const seen = new Set<string>();

  $("a[href*='/film/']").each((_index: number, element: any) => {
    const anchor = $(element);
    const href = String(anchor.attr("href") || "");
    const slug = coflixSlugFromLink(href);
    if (!slug || seen.has(slug)) return;

    const imageElement = anchor.find("img").first();
    let image = String(
      imageElement.attr("data-src") ||
      imageElement.attr("data-lazy-src") ||
      imageElement.attr("src") ||
      "",
    ).trim();
    if (image.startsWith("//")) image = "https:" + image;
    else if (image.startsWith("/")) image = baseUrl + image;

    const title = String(
      anchor.attr("title") ||
      imageElement.attr("alt") ||
      anchor.text() ||
      slug.replace(/-/g, " "),
    ).trim();

    seen.add(slug);
    posts.push({
      title: title || slug.replace(/-/g, " "),
      link: baseUrl + "/film/" + slug + "/",
      image,
      type: /saison-\d+/i.test(slug) ? "series" : "movie",
    });
  });

  return posts;
}

export async function coflixGetEpisodes(
  slug: string,
  providerContext: ProviderContext,
  signal?: AbortSignal,
): Promise<EpisodeLink[]> {
  const record = await coflixGetMovieRecord(slug, providerContext, signal);
  if (!record.movieId) return [];

  const { data } = await coflixGetJson(
    "/ajax/episode/list-episode?movieId=" + encodeURIComponent(record.movieId),
    providerContext,
    signal,
  );
  const html = typeof data?.html === "string" ? data.html : "";
  const rows = coflixEpisodeRows(html);
  const language = coflixLanguage(slug);
  const seasonMatch = slug.match(/saison-(\d+)/i);
  const seasonNumber = seasonMatch ? Number(seasonMatch[1]) : undefined;

  if (rows.length > 0) {
    return rows.map((row) => ({
      ...(seasonNumber ? { seasonNumber } : {}),
      episodeNumber: row.number,
      title: "Épisode " + row.number,
      link: row.id + "|" + language,
    }));
  }

  // The source page exposes the first episode ID even when the episode-list
  // endpoint is empty. Do not invent IDs for the remaining episodes.
  if (record.firstEpisodeId) {
    return [{
      ...(seasonNumber ? { seasonNumber } : {}),
      episodeNumber: 1,
      title: "Épisode 1",
      link: record.firstEpisodeId + "|" + language,
    }];
  }

  return [];
}
