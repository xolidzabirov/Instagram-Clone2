"use client";

import type { MapPostMarker, MapPostsQuery } from "@ig/shared";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useMapPosts } from "@/entities/post";
import { useTranslations } from "@/shared/i18n";
import { cn } from "@/shared/lib";
import { Avatar, Button, EmptyState, ExploreIcon, Spinner } from "@/shared/ui";

type RegionKey = "world" | "centralAsia" | "europe" | "northAmerica" | "eastAsia";

const REGIONS: Record<RegionKey, MapPostsQuery> = {
  world: { swLat: -85, swLng: -180, neLat: 85, neLng: 180, limit: 50 },
  centralAsia: { swLat: 35, swLng: 46, neLat: 56, neLng: 88, limit: 50 },
  europe: { swLat: 35, swLng: -12, neLat: 71, neLng: 45, limit: 50 },
  northAmerica: { swLat: 15, swLng: -168, neLat: 72, neLng: -52, limit: 50 },
  eastAsia: { swLat: 10, swLng: 95, neLat: 55, neLng: 150, limit: 50 },
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function zoomBounds(bounds: MapPostsQuery, factor: number): MapPostsQuery {
  const latSpan = (bounds.neLat - bounds.swLat) * factor;
  const lngSpan = (bounds.neLng - bounds.swLng) * factor;
  const centerLat = (bounds.swLat + bounds.neLat) / 2;
  const centerLng = (bounds.swLng + bounds.neLng) / 2;
  return {
    swLat: clamp(centerLat - latSpan / 2, -85, 85),
    neLat: clamp(centerLat + latSpan / 2, -85, 85),
    swLng: clamp(centerLng - lngSpan / 2, -180, 180),
    neLng: clamp(centerLng + lngSpan / 2, -180, 180),
    limit: bounds.limit,
  };
}

/** Interactive geotagged posts map backed by GET /map/posts bounding-box queries */
export function MapPage() {
  const t = useTranslations("map");
  const [region, setRegion] = useState<RegionKey>("world");
  const [bounds, setBounds] = useState<MapPostsQuery>(REGIONS.world);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const mapQuery = useMapPosts(bounds);
  const markers = useMemo(() => mapQuery.data ?? [], [mapQuery.data]);
  const selected: MapPostMarker | null = useMemo(
    () => markers.find((m) => m.id === selectedId) ?? markers[0] ?? null,
    [markers, selectedId]
  );

  const selectRegion = (key: RegionKey) => {
    setRegion(key);
    setBounds(REGIONS[key]);
    setSelectedId(null);
  };

  return (
    <div className="mx-auto flex w-full max-w-[975px] flex-col gap-5 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t("title")}</h1>
          <p className="text-sm text-muted">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(REGIONS) as RegionKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => selectRegion(key)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                region === key
                  ? "border-foreground bg-foreground text-background"
                  : "border-separator bg-background text-foreground hover:bg-hover"
              )}
            >
              {t(key)}
            </button>
          ))}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {/* Map Canvas */}
        <div className="relative h-[420px] overflow-hidden rounded-xl border border-separator bg-gradient-to-br from-sky-950/30 via-slate-900/20 to-emerald-950/30 dark:from-sky-950/60 dark:via-slate-900/70 dark:to-emerald-950/60">
          {/* Coordinate grid overlay */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(128,128,128,0.12)_1px,transparent_1px),linear-gradient(to_bottom,rgba(128,128,128,0.12)_1px,transparent_1px)] bg-[size:48px_48px]"
          />

          {/* Zoom Controls */}
          <div className="absolute right-3 top-3 z-20 flex flex-col gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              aria-label={t("zoomIn")}
              onClick={() => setBounds((b) => zoomBounds(b, 0.7))}
              className="size-8 px-0 font-bold"
            >
              +
            </Button>
            <Button
              size="sm"
              variant="secondary"
              aria-label={t("zoomOut")}
              onClick={() => setBounds((b) => zoomBounds(b, 1.4))}
              className="size-8 px-0 font-bold"
            >
              -
            </Button>
            <Button size="sm" variant="secondary" onClick={() => selectRegion("world")} className="h-8 px-2 text-xs">
              {t("reset")}
            </Button>
          </div>

          <div className="absolute bottom-3 left-3 z-10 rounded-full bg-background/85 px-3 py-1 text-xs font-medium backdrop-blur">
            {t("found", { count: markers.length })}
          </div>

          {mapQuery.isPending ? (
            <div className="flex size-full items-center justify-center">
              <Spinner />
            </div>
          ) : markers.length === 0 ? (
            <div className="flex size-full items-center justify-center p-6">
              <EmptyState icon={<ExploreIcon />} title={t("empty")} />
            </div>
          ) : (
            markers.map((marker) => {
              const xPct = clamp(
                ((marker.location.lng - bounds.swLng) / Math.max(0.001, bounds.neLng - bounds.swLng)) * 100,
                5,
                95
              );
              const yPct = clamp(
                ((bounds.neLat - marker.location.lat) / Math.max(0.001, bounds.neLat - bounds.swLat)) * 100,
                8,
                90
              );
              const isSelected = selected?.id === marker.id;

              return (
                <button
                  key={marker.id}
                  type="button"
                  onClick={() => setSelectedId(marker.id)}
                  style={{ left: `${xPct}%`, top: `${yPct}%` }}
                  aria-label={marker.location.name}
                  className={cn(
                    "absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 p-0.5 shadow-lg transition-transform hover:z-30 hover:scale-110",
                    isSelected ? "z-30 scale-115 border-primary ring-2 ring-primary/40" : "border-white bg-background"
                  )}
                >
                  <div className="relative size-10 overflow-hidden rounded-full bg-control">
                    {marker.thumbnail ? (
                      <Image src={marker.thumbnail} alt="" fill sizes="48px" className="object-cover" />
                    ) : (
                      <ExploreIcon className="m-2 size-5 text-muted" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Selected Post Inspector */}
        <aside className="flex flex-col rounded-xl border border-separator bg-background p-4">
          {selected ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <Avatar src={selected.author.avatar} alt={selected.author.username} size="sm" />
                <div className="min-w-0 flex-1">
                  <Link href={`/${selected.author.username}`} className="block truncate text-sm font-semibold hover:underline">
                    {selected.author.username}
                  </Link>
                  <p className="truncate text-xs text-muted">
                    {selected.location.name}
                    {selected.location.city ? ` · ${selected.location.city}` : ""}
                  </p>
                </div>
              </div>

              {selected.thumbnail && (
                <Link href={`/p/${selected.id}`} className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-control">
                  <Image src={selected.thumbnail} alt="" fill sizes="320px" className="object-cover" />
                </Link>
              )}

              {selected.caption && <p className="line-clamp-3 text-sm">{selected.caption}</p>}

              <div className="mt-1 flex flex-col gap-2">
                <Link
                  href={`/p/${selected.id}`}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  {t("openPost")}
                </Link>
                <Link
                  href={`/explore/locations/${selected.location.id}`}
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-separator px-4 text-sm font-semibold hover:bg-hover"
                >
                  {t("openLocation")}
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center text-center text-sm text-muted">
              {t("selectPin")}
            </div>
          )}
        </aside>
      </div>

      {/* Geotagged posts list for the active bounds */}
      {markers.length > 0 && (
        <section className="grid grid-cols-3 gap-1 sm:gap-2 md:grid-cols-4">
          {markers.map((marker) => (
            <Link
              key={marker.id}
              href={`/p/${marker.id}`}
              className="group relative aspect-square overflow-hidden rounded-md bg-control"
            >
              {marker.thumbnail && (
                <Image src={marker.thumbnail} alt="" fill sizes="240px" className="object-cover transition-transform group-hover:scale-105" />
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 p-2 text-xs text-white">
                <p className="truncate font-semibold">{marker.location.name}</p>
                <p className="truncate text-[11px] opacity-80">@{marker.author.username}</p>
              </div>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
