import { Post, ProviderContext } from "../types";

const BASE = "https://coflix.gold";
const headers = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
  "Accept": "application/json, text/javascript, */*; q=0.01",
  "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
  "X-Requested-With": "XMLHttpRequest",
  "Referer": BASE + "/",
};

function parsePosts(html: string, providerContext: ProviderContext): Post[] {
  const $ = providerContext.cheerio.load(html);
  const out: Post[] = [];
  $("a[href*='/film/']").each((_i: number, element: any) => {
    const anchor = $(element);
    const href = String(anchor.attr("href") || "");
    const slug = href.match(/\/film\/([^/?#]+)/i)?.[1];
    const image = String(anchor.find("img").first().attr("data-src") || anchor.find("img").first().attr("src") || "");
    const title = String(anchor.attr("title") || anchor.find("img").first().attr("alt") || anchor.text()).trim();
    if (!slug || !image || out.some(post => post.link === slug)) return;
    out.push({ title: title || slug.replace(/-/g, " "), link: slug, image: image.startsWith("//") ? "https:" + image : image });
  });
  return out;
}

export const getPosts = async ({ filter, signal, providerContext }: { filter: string; page: number; providerValue: string; signal: AbortSignal; providerContext: ProviderContext }): Promise<Post[]> => {
  const query = filter.startsWith("/ajax/search/suggest?keyword=") ? filter.split("keyword=")[1] || "" : filter;
  try {
    const res = await providerContext.axios.get(BASE + "/ajax/search/suggest?keyword=" + encodeURIComponent(query), { signal, headers });
    return parsePosts(String(res.data?.html || ""), providerContext);
  } catch { return []; }
};

export const getSearchPosts = async ({ searchQuery, signal, providerContext }: { searchQuery: string; page: number; providerValue: string; signal: AbortSignal; providerContext: ProviderContext }): Promise<Post[]> => {
  try {
    const res = await providerContext.axios.get(BASE + "/ajax/search/suggest?keyword=" + encodeURIComponent(searchQuery), { signal, headers });
    return parsePosts(String(res.data?.html || ""), providerContext);
  } catch { return []; }
};
