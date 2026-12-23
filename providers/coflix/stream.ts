import { ProviderContext, Stream } from "../types";
import { coflixAjaxHeaders, resolveCoflixBase } from "./common";

const SKIP_HOSTS = ["livavid.", "kakaflix."];

function isDirectMediaUrl(url: string): boolean {
  return /^https?:\/\//i.test(url) && /\.(m3u8|mp4)(?:$|[?#])/i.test(url);
}

export const getStream = async function ({
  link,
  signal,
  providerContext,
  isDownload = false,
}: {
  link: string;
  type?: string;
  signal?: AbortSignal;
  providerContext: ProviderContext;
  isDownload?: boolean;
}): Promise<Stream[]> {
  const [episodeId, language = "fr"] = String(link || "").split("|");
  if (!/^\d+$/.test(episodeId)) return [];

  try {
    const baseUrl = await resolveCoflixBase(providerContext, signal);
    const response = await providerContext.axios.post(
      baseUrl + "/ajax/episode/player?episode_id=" + encodeURIComponent(episodeId),
      "episode_id=" + encodeURIComponent(episodeId),
      {
        signal,
        timeout: 12000,
        headers: {
          ...coflixAjaxHeaders(baseUrl, providerContext),
          "Content-Type": "application/x-www-form-urlencoded",
        },
      },
    );

    const servers = response.data?.message;
    if (!Array.isArray(servers)) return [];

    const streams: Stream[] = [];
    const seen = new Set<string>();

    for (const server of servers) {
      let url = server?.server_link;
      if (url && typeof url === "object") url = url.url;
      if (typeof url !== "string") continue;
      url = url.trim();

      const lower = url.toLowerCase();
      if (SKIP_HOSTS.some((host) => lower.includes(host))) continue;
      // The Nuvio implementation resolves embed pages through its own
      // resolver library. Vega's documented ProviderContext exposes no such
      // resolver, so this port deliberately returns only verifiable media URLs.
      if (!isDirectMediaUrl(url) || lower.includes("tnmr.org") && !lower.includes("cdn-tnmr.org")) continue;
      if (seen.has(url)) continue;
      seen.add(url);

      const version = String(server?.version || "Coflix").trim();
      streams.push({
        server: version + (language === "ja" ? " · VOSTFR" : " · VF"),
        link: url,
        type: /\.m3u8(?:$|[?#])/i.test(url) ? "m3u8" : "mp4",
        quality: "HD",
        headers: {
          Referer: baseUrl + "/",
          ...providerContext.commonHeaders,
        },
      });
    }

    // Download and playback share the same verified direct-source list. There
    // are no DRM-specific fields or unverified embed URLs to expose.
    return isDownload ? streams : streams;
  } catch (error) {
    if (signal?.aborted) throw error;
    console.warn("[Coflix] stream failed:", error);
    return [];
  }
};
