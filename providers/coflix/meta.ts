import { Info, ProviderContext } from "../types";

const BASE = "https://coflix.gold";
const headers = { "User-Agent": "Mozilla/5.0", "Referer": BASE + "/" };

export const getMeta = async ({ link, providerContext }: { link: string; providerContext: ProviderContext }): Promise<Info> => {
  try {
    const slug = link.replace(/^.*\/film\//, "").replace(/\/$/, "");
    const res = await providerContext.axios.get(BASE + "/film/" + slug + "/", { headers });
    const html = String(res.data || "");
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s*[-|].*$/, "").trim() || slug.replace(/-/g, " ");
    const image = html.match(/property=["']og:image["'] content=["']([^"']+)/i)?.[1] || "";
    const synopsis = html.match(/property=["']og:description["'] content=["']([^"']+)/i)?.[1] || "";
    const id = html.match(/id=["']watch-page["'][\s\S]{0,200}?data-id=["'](\d+)/i)?.[1] || "";
    const ep = html.match(/data-ep-name=["'](\d+)/i)?.[1] || "";
    return { title, image, synopsis, imdbId: "", type: /saison|episode/i.test(slug) ? "series" : "movie", linkList: [{ title, directLinks: ep ? [{ title: "Épisode 1", link: ep + "|" + id }] : id ? [{ title: "Lecture", link: id }] : [] }] };
  } catch {
    return { title: "", image: "", synopsis: "", imdbId: "", type: "movie", linkList: [] };
  }
};
