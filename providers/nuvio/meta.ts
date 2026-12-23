import { Info, Link, ProviderContext } from "../types";
import {
  imageUrl,
  movieLink,
  parseNuvioLink,
  seasonLink,
  tmdbGet,
} from "./common";

export const getMeta = async function ({
  link,
  providerContext,
}: {
  link: string;
  providerContext: ProviderContext;
}): Promise<Info> {
  const parsed = parseNuvioLink(link);
  if (!parsed) {
    throw new Error("Nuvio: lien inconnu (" + String(link || "") + ")");
  }

  const isTv = parsed.kind !== "movie";
  const type = isTv ? "tv" : "movie";
  const id = parsed.id;
  const data = await tmdbGet(
    `/${type}/${id}?language=fr-FR&append_to_response=external_ids,credits`,
    providerContext,
  );

  const title = String(data?.title || data?.name || "").trim();
  const poster = imageUrl(data?.poster_path, "w500");
  const backdrop = imageUrl(data?.backdrop_path, "original") || poster;
  const tags = Array.isArray(data?.genres)
    ? data.genres
        .map((genre: any) => String(genre?.name || "").trim())
        .filter(Boolean)
    : undefined;
  const cast = Array.isArray(data?.credits?.cast)
    ? data.credits.cast
        .slice(0, 12)
        .map((person: any) => String(person?.name || "").trim())
        .filter(Boolean)
    : undefined;
  const rating =
    typeof data?.vote_average === "number" && data.vote_average > 0
      ? data.vote_average.toFixed(1)
      : undefined;
  const imdbId = String(
    data?.external_ids?.imdb_id || data?.imdb_id || "",
  ).trim();

  const linkList: Link[] = [];
  if (!isTv) {
    linkList.push({
      title: "Film",
      directLinks: [
        {
          title: "Regarder",
          link: movieLink(id),
          type: "movie",
        },
      ],
    });
  } else {
    const seasons = Array.isArray(data?.seasons)
      ? data.seasons
          .filter((season: any) => Number(season?.season_number) > 0)
          .sort(
            (a: any, b: any) =>
              Number(a.season_number) - Number(b.season_number),
          )
      : [];

    if (seasons.length === 0) {
      linkList.push({
        seasonNumber: 1,
        title: "Saison 1",
        episodesLink: seasonLink(id, 1),
      });
    } else {
      for (const season of seasons) {
        const seasonNumber = Number(season.season_number);
        linkList.push({
          seasonNumber,
          title: String(season.name || "Saison " + seasonNumber),
          episodesLink: seasonLink(id, seasonNumber),
        });
      }
    }
  }

  return {
    title: title || "Titre " + id,
    image: backdrop || poster,
    ...(poster ? { poster } : {}),
    synopsis: String(data?.overview || ""),
    imdbId,
    tmdbId: id,
    type: isTv ? "series" : "movie",
    ...(tags && tags.length > 0 ? { tags } : {}),
    ...(cast && cast.length > 0 ? { cast } : {}),
    ...(rating ? { rating } : {}),
    linkList,
    webUrl: `https://www.themoviedb.org/${type}/${id}`,
  };
};
