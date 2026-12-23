import { Info, Link, ProviderContext } from "../types";
import {
  coflixEpisodeRows,
  coflixGetEpisodes,
  coflixGetMovieRecord,
  coflixSlugFromLink,
} from "./common";

function getMetaContent($: any, property: string): string {
  return String(
    $('meta[property="' + property + '"]').attr("content") ||
    $('meta[name="' + property + '"]').attr("content") ||
    "",
  ).trim();
}

function decodeText(value: string): string {
  return String(value || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/\s+/g, " ").trim();
}

export const getMeta = async function ({
  link,
  providerContext,
}: {
  link: string;
  providerContext: ProviderContext;
}): Promise<Info> {
  const slug = coflixSlugFromLink(link);

  try {
    const record = await coflixGetMovieRecord(slug, providerContext);
    const $ = providerContext.cheerio.load(record.html);
    const title = decodeText(
      getMetaContent($, "og:title") ||
      $("h1").first().text() ||
      $("title").first().text() ||
      slug.replace(/-/g, " "),
    );
    const image = getMetaContent($, "og:image") ||
      String($("meta[name='twitter:image']").attr("content") || "");
    const synopsis = decodeText(
      getMetaContent($, "og:description") ||
      $("meta[name='description']").attr("content") ||
      $(".description, .film-description, .detail-description").first().text(),
    );

    const isSeries = /saison-\d+/i.test(slug);
    const seasonMatch = slug.match(/saison-(\d+)/i);
    const seasonNumber = seasonMatch ? Number(seasonMatch[1]) : undefined;
    const linkList: Link[] = [];

    if (isSeries) {
      // Vega will call episodes.ts with this opaque provider-owned value.
      linkList.push({
        ...(seasonNumber ? { seasonNumber } : {}),
        title: seasonNumber ? "Saison " + seasonNumber : title,
        episodesLink: "coflix-season:" + slug,
      });
    } else {
      const firstEpisodeId =
        record.firstEpisodeId ||
        (record.html.match(/\/ep-(\d+)/i) || [])[1] ||
        "";
      linkList.push({
        title: "Film",
        directLinks: firstEpisodeId
          ? [{
              title: "Lecture",
              link: firstEpisodeId + "|fr",
              type: "movie",
            }]
          : [],
      });
    }

    return {
      title,
      image,
      poster: image || undefined,
      synopsis,
      imdbId: "",
      type: isSeries ? "series" : "movie",
      linkList,
      webUrl: record.baseUrl + "/film/" + slug + "/",
    };
  } catch (error) {
    console.warn("[Coflix] metadata failed:", error);
    return {
      title: slug.replace(/-/g, " "),
      image: "",
      synopsis: "",
      imdbId: "",
      type: /saison-\d+/i.test(slug) ? "series" : "movie",
      linkList: [],
    };
  }
};
