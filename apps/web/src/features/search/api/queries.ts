"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CreateSearchHistoryInput, SearchHistoryItem, SearchQueryInput, SearchResult } from "@ig/shared";
import { searchApi } from "./searchApi";

export const searchKeys = {
  all: ["search"] as const,
  query: (q: string, type: string) => [...searchKeys.all, "query", q, type] as const,
  history: () => [...searchKeys.all, "history"] as const,
};

export function useSearch(query: SearchQueryInput) {
  const q = query.q ?? "";
  const type = query.type ?? "all";
  return useQuery<SearchResult>({
    queryKey: searchKeys.query(q, type),
    queryFn: () => searchApi.search(query),
    enabled: Boolean(q.trim()),
    staleTime: 30 * 1000,
  });
}

export function useSearchHistory() {
  return useQuery<SearchHistoryItem[]>({
    queryKey: searchKeys.history(),
    queryFn: searchApi.history,
    staleTime: 60 * 1000,
  });
}

export function useAddSearchHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateSearchHistoryInput) => searchApi.addHistory(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: searchKeys.history() });
    },
  });
}

export function useRemoveSearchHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => searchApi.removeHistory(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: searchKeys.history() });
    },
  });
}

export function useClearSearchHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => searchApi.clearHistory(),
    onSuccess: () => {
      queryClient.setQueryData(searchKeys.history(), []);
    },
  });
}
