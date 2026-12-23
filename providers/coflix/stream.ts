import { ProviderContext, Stream } from "../types";

const BASE = "https://coflix.gold";
const headers = { "User-Agent": "Mozilla/5.0", "Referer": BASE + "/", "X-Requested-With": "XMLHttpRequest" };

export const getStream = async ({ link, providerContext }: { link: string; providerContext: ProviderContext }): Promise<Stream[]> => {
  try {
    const [episodeId] = link.split("|");
    if (!/^\d+$/.test(episodeId)) return [];
    const res = await providerContext.axios.post(BASE + "/ajax/episode/player?episode_id=" + episodeId,
      "episode_id=" + encodeURIComponent(episodeId),
      { headers: { ...headers, "Content-Type": "application/x-www-form-urlencoded" } });
    const servers = res.data?.message;
    if (!Array.isArray(servers)) return [];
    const out: Stream[] = [];
    for (const server of servers) {
      let url = server?.server_link;
      if (url && typeof url === "object") url = url.url;
      if (typeof url !== "string" || !/^https?:\/\//i.test(url)) continue;
      if (/\.m3u8(?:$|\?)/i.test(url)) out.push({ server: String(server.version || "Coflix"), link: url, type: "m3u8" });
      else if (/\.mp4(?:$|\?)/i.test(url)) out.push({ server: String(server.version || "Coflix"), link: url, type: "mp4" });
    }
    return out;
  } catch { return []; }
};
