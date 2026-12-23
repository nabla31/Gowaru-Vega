import { EpisodeLink, ProviderContext } from "../types";
import { coflixGetEpisodes } from "./common";

export const getEpisodes = async function ({
  url,
  providerContext,
}: {
  url: string;
  providerContext: ProviderContext;
}): Promise<EpisodeLink[]> {
  const prefix = "coflix-season:";
  const slug = String(url || "").startsWith(prefix)
    ? String(url).slice(prefix.length)
    : String(url || "");

  if (!slug || slug.includes("/") || slug.includes("..")) return [];

  try {
    return await coflixGetEpisodes(slug, providerContext);
  } catch (error) {
    console.warn("[Coflix] episodes failed:", error);
    return [];
  }
};
