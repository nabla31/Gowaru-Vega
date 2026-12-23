import { Post, ProviderContext } from "../types";
import { coflixGetHtml, coflixGetJson, coflixParsePosts } from "./common";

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
  // The current Coflix source documents the homepage and the AJAX suggest
  // endpoint, but no stable pagination parameter for the homepage.
  if (page > 1) return [];

  try {
    if (String(filter || "") === "home") {
      const { baseUrl, html } = await coflixGetHtml("/", providerContext, signal);
      return coflixParsePosts(html, baseUrl, providerContext);
    }

    const query = String(filter || "").replace(/^search:/, "").trim();
    if (!query) return [];
    const { data, baseUrl } = await coflixGetJson(
      "/ajax/search/suggest?keyword=" + encodeURIComponent(query),
      providerContext,
      signal,
    );
    return coflixParsePosts(String(data?.html || ""), baseUrl, providerContext);
  } catch (error) {
    if (signal?.aborted) throw error;
    console.warn("[Coflix] getPosts failed:", error);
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
  if (!query || page > 1) return [];

  try {
    const { data, baseUrl } = await coflixGetJson(
      "/ajax/search/suggest?keyword=" + encodeURIComponent(query),
      providerContext,
      signal,
    );
    return coflixParsePosts(String(data?.html || ""), baseUrl, providerContext);
  } catch (error) {
    if (signal?.aborted) throw error;
    console.warn("[Coflix] search failed:", error);
    return [];
  }
};
