import type { CreateSearchHistoryInput, SearchHistoryItem, SearchQueryInput, SearchResult } from "@ig/shared";
import { http } from "@/shared/api";

export const searchApi = {
  search: (query: SearchQueryInput) =>
    http.get<SearchResult>("/search", { params: query }).then((res) => res.data),

  history: () => http.get<SearchHistoryItem[]>("/search/history").then((res) => res.data),

  addHistory: (body: CreateSearchHistoryInput) =>
    http.post<SearchHistoryItem>("/search/history", body).then((res) => res.data),

  removeHistory: (id: string) => http.delete(`/search/history/${id}`).then(() => undefined),

  clearHistory: () => http.delete("/search/history").then(() => undefined),
};
