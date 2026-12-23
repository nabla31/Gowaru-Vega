import { Post, ProviderContext } from "../types";
import { imageUrl, movieLink, seriesLink, tmdbGet, yearOf } from "./common";

type PostSource = { path: string; fallbackType?: "movie" | "tv" };

function resolveFilter(filter: string, page: number): PostSource {
  const safePage = Math.max(1, Number(page) || 1);
  const value = String(filter || "").trim();
  const query = `language=fr-FR&page=${safePage}`;

  if (value === "movie_popular") {
    return { path: `/movie/popular?${query}`, fallbackType: "movie" };
  }
  if (value === "tv_popular") {
    return { path: `/tv/popular?${query}`, fallbackType: "tv" };
  }
  if (value === "movie_top") {
    return { path: `/movie/top_rated?${query}`, fallbackType: "movie" };
  }
  if (value === "tv_top") {
    return { path: `/tv/top_rated?${query}`, fallbackType: "tv" };
  }
  if (value === "anime_popular") {
    return {
      path: `/discover/tv?${query}&with_genres=16&with_original_language=ja&sort_by=popularity.desc`,
      fallbackType: "tv",
    };
  }
  if (value === "movie_animation") {
    return {
      path: `/discover/movie?${query}&with_genres=16&sort_by=popularity.desc`,
      fallbackType: "movie",
    };
  }
  const genre = value.match(/^genre_movie_(\d+)$/);
  if (genre) {
    return {
      path: `/discover/movie?${query}&with_genres=${genre[1]}&sort_by=popularity.desc`,
      fallbackType: "movie",
    };
  }
  return { path: `/trending/all/week?${query}` };
}

function toPost(item: any, fallbackType?: "movie" | "tv"): Post | null {
  if (!item || typeof item !== "object") return null;
  if (item.adult === true) return null;
  const mediaType =
    item.media_type === "movie" || item.media_type === "tv"
      ? item.media_type
      : fallbackType;
  if (!mediaType) return null;
  if (item.id === undefined || item.id === null) return null;

  const title = String(
    item.title || item.name || item.original_title || item.original_name || "",
  ).trim();
  if (!title) return null;

  const isTv = mediaType === "tv";
  const image = imageUrl(item.poster_path, "w500");
  const background = imageUrl(item.backdrop_path, "w780");
  const year = yearOf(item);
  const rating =
    typeof item.vote_average === "number" && item.vote_average > 0
      ? Math.round(item.vote_average * 10) / 10
      : undefined;

  return {
    title,
    link: isTv ? seriesLink(item.id) : movieLink(item.id),
    image: image || background,
    type: isTv ? "series" : "movie",
    ...(year ? { year } : {}),
    ...(rating !== undefined ? { rating } : {}),
    ...(item.overview ? { description: String(item.overview) } : {}),
    ...(background ? { background } : {}),
  };
}

export const getPosts = async function ({
  filter,
  page = 1,
  signal,
  providerContext,
}: {
  filter: string;
  page: number;
  providerValue: string;
  signal: AbortSignal;
  providerContext: ProviderContext;
}): Promise<Post[]> {
  try {
    const source = resolveFilter(filter, page);
    const data = await tmdbGet(source.path, providerContext, signal);
    const results = Array.isArray(data?.results) ? data.results : [];
    return results
      .map((item: any) => toPost(item, source.fallbackType))
      .filter(Boolean) as Post[];
  } catch (error) {
    if (signal?.aborted) throw error;
    console.warn("[Nuvio] getPosts failed:", error);
    return [];
  }
};

export const getSearchPosts = async function ({
  searchQuery,
  page = 1,
  signal,
  providerContext,
}: {
  searchQuery: string;
  page: number;
  providerValue: string;
  signal: AbortSignal;
  providerContext: ProviderContext;
}): Promise<Post[]> {
  const query = String(searchQuery || "").trim();
  if (!query) return [];

  try {
    const safePage = Math.max(1, Number(page) || 1);
    const data = await tmdbGet(
      `/search/multi?language=fr-FR&page=${safePage}&include_adult=false&query=${encodeURIComponent(query)}`,
      providerContext,
      signal,
    );
    const results = Array.isArray(data?.results) ? data.results : [];
    return results
      .filter((item: any) => item?.media_type === "movie" || item?.media_type === "tv")
      .map((item: any) => toPost(item))
      .filter(Boolean) as Post[];
  } catch (error) {
    if (signal?.aborted) throw error;
    console.warn("[Nuvio] search failed:", error);
    return [];
  }
};
