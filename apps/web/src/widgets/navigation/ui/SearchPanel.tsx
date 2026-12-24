"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiSearch, FiX, FiClock } from "react-icons/fi";
import { Avatar, Spinner } from "@/shared/ui";
import { profileRoute } from "@/shared/config";
import { useFormatCount } from "@/shared/i18n";
import { LocationIcon, VerifiedIcon } from "@/shared/ui/icons";
import { useNavigationStore } from "../model/useNavigationStore";
import {
  useAddSearchHistory,
  useClearSearchHistory,
  useRemoveSearchHistory,
  useSearch,
  useSearchHistory,
} from "@/features/search";

export function SearchPanel() {
  const isOpen = useNavigationStore((s) => s.activePanel === "search");
  const closePanel = useNavigationStore((s) => s.closePanel);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const formatCount = useFormatCount();

  // Debounce typing by 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const { data: searchResults, isLoading: isSearching } = useSearch({
    q: debouncedQuery,
    type: "all",
  });

  const { data: history = [] } = useSearchHistory();
  const addHistory = useAddSearchHistory();
  const removeHistory = useRemoveSearchHistory();
  const clearHistory = useClearSearchHistory();

  if (!isOpen) return null;

  const handleSelectUser = (user: { id: string; username: string }) => {
    addHistory.mutate({ type: "USER", targetId: user.id });
    closePanel();
  };

  const handleSelectHashtag = (hashtag: { id: string; name: string }) => {
    addHistory.mutate({ type: "HASHTAG", targetId: hashtag.id });
    closePanel();
  };

  const handleSelectLocation = (loc: { id: string; name: string }) => {
    addHistory.mutate({ type: "LOCATION", targetId: loc.id });
    closePanel();
  };

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-20" onClick={closePanel} />

      {/* Drawer */}
      <div className="fixed inset-x-0 top-14 bottom-12 z-30 flex flex-col bg-background md:inset-x-auto md:left-[72px] md:top-0 md:bottom-0 md:w-[397px] md:rounded-r-2xl md:border-r md:border-separator md:shadow-[4px_0_24px_rgba(0,0,0,0.15)] animate-slide-in-left select-none">
        {/* Header */}
        <div className="p-6 border-b border-separator flex flex-col gap-6">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Поиск</h2>
          <div className="relative">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск..."
              autoFocus
              className="w-full pl-10 pr-9 py-2.5 bg-secondary/50 rounded-lg text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 transition"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded-full bg-secondary"
                aria-label="Очистить"
              >
                <FiX className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto py-2">
          {debouncedQuery === "" ? (
            <div>
              <div className="flex items-center justify-between px-6 py-2">
                <span className="text-sm font-semibold text-foreground">Недавнее</span>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearHistory.mutate()}
                    className="text-xs font-semibold text-primary hover:opacity-80 transition-opacity"
                  >
                    Очистить всё
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-muted-foreground text-sm gap-2">
                  <FiClock className="w-8 h-8 opacity-40" />
                  <span>Нет недавних поисковых запросов.</span>
                </div>
              ) : (
                <div className="flex flex-col mt-2">
                  {history.map((item) => {
                    if (item.type === "USER" && item.targetUser) {
                      const user = item.targetUser;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between px-6 py-3 hover:bg-hover cursor-pointer transition-colors"
                        >
                          <Link
                            href={profileRoute(user.username)}
                            onClick={() => handleSelectUser(user)}
                            className="flex items-center gap-3 min-w-0 flex-1"
                          >
                            <Avatar src={user.avatar} alt={user.username} size="md" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold truncate flex items-center gap-1 text-foreground">
                                {user.username}
                                {user.isVerified && <VerifiedIcon className="size-3.5 text-primary" />}
                              </p>
                              {user.fullName && (
                                <p className="text-xs text-muted-foreground truncate">{user.fullName}</p>
                              )}
                            </div>
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeHistory.mutate(item.id)}
                            className="text-muted-foreground hover:text-foreground p-1"
                            aria-label="Удалить"
                          >
                            <FiX className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    }

                    if (item.type === "HASHTAG" && item.targetHashtag) {
                      const tag = item.targetHashtag;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between px-6 py-3 hover:bg-hover cursor-pointer transition-colors"
                        >
                          <Link
                            href={`/explore/tags/${tag.name}`}
                            onClick={() => handleSelectHashtag(tag)}
                            className="flex items-center gap-3 min-w-0 flex-1"
                          >
                            <div className="size-11 rounded-full border border-separator flex items-center justify-center font-bold text-foreground text-lg">
                              #
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold truncate text-foreground">#{tag.name}</p>
                              <p className="text-xs text-muted-foreground truncate">
                                {formatCount(tag.postsCount)} публикаций
                              </p>
                            </div>
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeHistory.mutate(item.id)}
                            className="text-muted-foreground hover:text-foreground p-1"
                            aria-label="Удалить"
                          >
                            <FiX className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    }

                    if (item.type === "LOCATION" && item.targetLocation) {
                      const loc = item.targetLocation;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between px-6 py-3 hover:bg-hover cursor-pointer transition-colors"
                        >
                          <Link
                            href={`/explore/locations/${loc.id}`}
                            onClick={() => handleSelectLocation(loc)}
                            className="flex items-center gap-3 min-w-0 flex-1"
                          >
                            <div className="size-11 rounded-full border border-separator flex items-center justify-center text-foreground">
                              <LocationIcon className="size-5" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold truncate text-foreground">{loc.name}</p>
                              {loc.city && (
                                <p className="text-xs text-muted-foreground truncate">{loc.city}</p>
                              )}
                            </div>
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeHistory.mutate(item.id)}
                            className="text-muted-foreground hover:text-foreground p-1"
                            aria-label="Удалить"
                          >
                            <FiX className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    }

                    return null;
                  })}
                </div>
              )}
            </div>
          ) : isSearching ? (
            <div className="flex justify-center py-16">
              <Spinner className="size-6 text-muted-foreground" />
            </div>
          ) : !searchResults || (searchResults.users.length === 0 && searchResults.hashtags.length === 0 && searchResults.locations.length === 0) ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground text-sm">
              <span>Результатов не найдено.</span>
            </div>
          ) : (
            <div className="flex flex-col">
              {/* Users */}
              {searchResults.users.map((user) => (
                <Link
                  key={user.id}
                  href={profileRoute(user.username)}
                  onClick={() => handleSelectUser(user)}
                  className="flex items-center gap-3 px-6 py-3 hover:bg-hover transition-colors"
                >
                  <Avatar src={user.avatar} alt={user.username} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate flex items-center gap-1 text-foreground">
                      {user.username}
                      {user.isVerified && <VerifiedIcon className="size-3.5 text-primary" />}
                    </p>
                    {user.fullName && (
                      <p className="text-xs text-muted-foreground truncate">{user.fullName}</p>
                    )}
                  </div>
                </Link>
              ))}

              {/* Hashtags */}
              {searchResults.hashtags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/explore/tags/${tag.name}`}
                  onClick={() => handleSelectHashtag(tag)}
                  className="flex items-center gap-3 px-6 py-3 hover:bg-hover transition-colors"
                >
                  <div className="size-11 rounded-full border border-separator flex items-center justify-center font-bold text-foreground text-lg">
                    #
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate text-foreground">#{tag.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {formatCount(tag.postsCount)} публикаций
                    </p>
                  </div>
                </Link>
              ))}

              {/* Locations */}
              {searchResults.locations.map((loc) => (
                <Link
                  key={loc.id}
                  href={`/explore/locations/${loc.id}`}
                  onClick={() => handleSelectLocation(loc)}
                  className="flex items-center gap-3 px-6 py-3 hover:bg-hover transition-colors"
                >
                  <div className="size-11 rounded-full border border-separator flex items-center justify-center text-foreground">
                    <LocationIcon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate text-foreground">{loc.name}</p>
                    {loc.city && <p className="text-xs text-muted-foreground truncate">{loc.city}</p>}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
