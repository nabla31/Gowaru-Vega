import { EpisodeLink, ProviderContext } from "../types";
import { episodeLink, imageUrl, parseNuvioLink, tmdbGet } from "./common";

export const getEpisodes = async function ({
  url,
  providerContext,
}: {
  url: string;
  providerContext: ProviderContext;
}): Promise<EpisodeLink[]> {
  const parsed = parseNuvioLink(url);
  if (!parsed || parsed.kind !== "season") return [];

  try {
    const data = await tmdbGet(
      `/tv/${parsed.id}/season/${parsed.season}?language=fr-FR`,
      providerContext,
    );
    const episodes = Array.isArray(data?.episodes) ? data.episodes : [];
    return episodes
      .filter(
        (episode: any) =>
          Number.isFinite(Number(episode?.episode_number)) &&
          Number(episode.episode_number) > 0,
      )
      .sort(
        (a: any, b: any) =>
          Number(a.episode_number) - Number(b.episode_number),
      )
      .map((episode: any) => {
        const number = Number(episode.episode_number);
        const image = imageUrl(episode.still_path, "w500");
        return {
          seasonNumber: parsed.season,
          episodeNumber: number,
          title: episode.name
            ? `${number}. ${String(episode.name)}`
            : `Épisode ${number}`,
          link: episodeLink(parsed.id, parsed.season, number),
          ...(episode.overview
            ? { description: String(episode.overview) }
            : {}),
          ...(image ? { image } : {}),
        };
      });
  } catch (error) {
    console.warn("[Nuvio] getEpisodes failed:", error);
    return [];
  }
};
