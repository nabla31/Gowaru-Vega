import { Post, ProviderContext } from "../types";

const BASE = "https://coflix.gold";
const headers = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
  "Accept": "application/json, text/javascript, */*; q=0.01",
  "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
  "X-Requested-With": "XMLHttpRequest",
  "Referer": BASE + "/",
};

function parsePosts(html: string): Post[] {
  const $ = requireCheerio(html);
  return $;
}
function requireCheerio(html: string): Post[] {
  const out: Post[] = [];
  const re = /<a\b[^>]*href=["'](https?:\/\/[^"']*coflix\.[a-z]+\/film\/([^/"']+))[^"']*["'][^>]*>[\s\S]*?<img\b[^>]*src=["']([^"']+)["'][^>]*>[\s\S]*?<([^>]+)?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const slug = m[2];
    const image = m[3];
    if (!slug || !image || out.some(p => p.link === slug)) continue;
    const titleMatch = m[0].match(/(?:title|alt)=["']([^"']+)/i);
    out.push({ title: titleMatch?.[1] || slug.replace(/-/g, " "), link: slug, image: image.startsWith("//") ? "https:" + image : image });
  }
  return out;
}

export const getPosts = async ({ filter, signal, providerContext }: { filter: string; page: number; providerValue: string; signal: AbortSignal; providerContext: ProviderContext }): Promise<Post[]> => {
  const query = filter.startsWith("/") ? "" : filter;
  try {
    const res = await providerContext.axios.get(BASE + "/ajax/search/suggest?keyword=" + encodeURIComponent(query), { signal, headers });
    return parsePosts(String(res.data?.html || ""));
  } catch { return []; }
};

export const getSearchPosts = async ({ searchQuery, signal, providerContext }: { searchQuery: string; page: number; providerValue: string; signal: AbortSignal; providerContext: ProviderContext }): Promise<Post[]> => {
  try {
    const res = await providerContext.axios.get(BASE + "/ajax/search/suggest?keyword=" + encodeURIComponent(searchQuery), { signal, headers });
    return parsePosts(String(res.data?.html || ""));
  } catch { return []; }
};
