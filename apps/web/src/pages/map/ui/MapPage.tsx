"use client";

import type { MapPostMarker, MapPostsQuery } from "@ig/shared";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useMapPosts } from "@/entities/post";
import { useTranslations } from "@/shared/i18n";
import { cn, useDebouncedValue } from "@/shared/lib";
import { Avatar, Button, EmptyState, ExploreIcon, Spinner } from "@/shared/ui";

type RegionKey = "world" | "centralAsia" | "europe" | "northAmerica" | "eastAsia";

const TILE_SIZE = 256;
const MIN_ZOOM = 2;
const MAX_ZOOM = 14;

const PRESETS: Record<RegionKey, { lat: number; lng: number; zoom: number }> = {
  world: { lat: 34, lng: 35, zoom: 2 },
  centralAsia: { lat: 40.2, lng: 69.5, zoom: 5 },
  europe: { lat: 48.5, lng: 14.0, zoom: 4 },
  northAmerica: { lat: 39.5, lng: -98.0, zoom: 3 },
  eastAsia: { lat: 35.0, lng: 118.0, zoom: 4 },
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function lngToWorldPx(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * TILE_SIZE * Math.pow(2, zoom);
}

function latToWorldPx(lat: number, zoom: number): number {
  const sinLat = Math.sin((clamp(lat, -85, 85) * Math.PI) / 180);
  const y = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
  return y * TILE_SIZE * Math.pow(2, zoom);
}

function worldPxToLng(px: number, zoom: number): number {
  return (px / (TILE_SIZE * Math.pow(2, zoom))) * 360 - 180;
}

function worldPxToLat(py: number, zoom: number): number {
  const worldSize = TILE_SIZE * Math.pow(2, zoom);
  const n = Math.PI - (2 * Math.PI * clamp(py, 1, worldSize - 1)) / worldSize;
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

/** Interactive OpenStreetMap slippy tile map backed by GET /map/posts bounding-box queries */
export function MapPage() {
  const t = useTranslations("map");
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 640, height: 440 });
  const [region, setRegion] = useState<RegionKey>("world");
  const [view, setView] = useState(PRESETS.world);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; worldX: number; worldY: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setSize({ width: el.clientWidth || 640, height: el.clientHeight || 440 });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const centerWorldX = lngToWorldPx(view.lng, view.zoom);
  const centerWorldY = latToWorldPx(view.lat, view.zoom);
  const topLeftX = centerWorldX - size.width / 2;
  const topLeftY = centerWorldY - size.height / 2;

  const bounds = useMemo<MapPostsQuery>(() => {
    const swLat = clamp(worldPxToLat(topLeftY + size.height, view.zoom), -85, 85);
    const neLat = clamp(worldPxToLat(topLeftY, view.zoom), -85, 85);
    const rawSwLng = worldPxToLng(topLeftX, view.zoom);
    const rawNeLng = worldPxToLng(topLeftX + size.width, view.zoom);
    // When zoomed out so wide the map shows > 360 deg, query the full longitude span
    const span = rawNeLng - rawSwLng;
    const swLng = span >= 355 ? -180 : clamp(rawSwLng, -180, 180);
    const neLng = span >= 355 ? 180 : clamp(rawNeLng, -180, 180);
    return {
      swLat: Math.min(swLat, neLat),
      neLat: Math.max(swLat, neLat),
      swLng: Math.min(swLng, neLng),
      neLng: Math.max(swLng, neLng),
      limit: 60,
    };
  }, [topLeftX, topLeftY, size.width, size.height, view.zoom]);

  const debouncedBounds = useDebouncedValue(bounds, 220);
  const mapQuery = useMapPosts(debouncedBounds);
  const markers = useMemo(() => mapQuery.data ?? [], [mapQuery.data]);
  const selected: MapPostMarker | null = useMemo(
    () => markers.find((m) => m.id === selectedId) ?? markers[0] ?? null,
    [markers, selectedId]
  );

  const tiles = useMemo(() => {
    const numTiles = Math.pow(2, view.zoom);
    const minTileX = Math.floor(topLeftX / TILE_SIZE);
    const maxTileX = Math.floor((topLeftX + size.width) / TILE_SIZE);
    const minTileY = Math.max(0, Math.floor(topLeftY / TILE_SIZE));
    const maxTileY = Math.min(numTiles - 1, Math.floor((topLeftY + size.height) / TILE_SIZE));
    const list: { key: string; url: string; left: number; top: number }[] = [];
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      const wrappedX = ((tx % numTiles) + numTiles) % numTiles;
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        list.push({
          key: `${view.zoom}/${tx}/${ty}`,
          url: `https://tile.openstreetmap.org/${view.zoom}/${wrappedX}/${ty}.png`,
          left: tx * TILE_SIZE - topLeftX,
          top: ty * TILE_SIZE - topLeftY,
        });
      }
    }
    return list;
  }, [view.zoom, topLeftX, topLeftY, size.width, size.height]);

  const selectRegion = (key: RegionKey) => {
    setRegion(key);
    setView(PRESETS[key]);
    setSelectedId(null);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, worldX: centerWorldX, worldY: centerWorldY };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextLat = clamp(worldPxToLat(dragRef.current.worldY - dy, view.zoom), -82, 82);
    const rawLng = worldPxToLng(dragRef.current.worldX - dx, view.zoom);
    const nextLng = ((((rawLng + 180) % 360) + 360) % 360) - 180;
    setView((prev) => ({ ...prev, lat: nextLat, lng: nextLng }));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="mx-auto flex w-full max-w-[975px] flex-col gap-5 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t("title")}</h1>
          <p className="text-sm text-muted">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(PRESETS) as RegionKey[]).map((key) => (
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
        {/* Interactive OpenStreetMap Tile Viewport */}
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative h-[440px] cursor-grab overflow-hidden rounded-xl border border-separator bg-slate-900/20 touch-none select-none active:cursor-grabbing"
        >
          {/* OpenStreetMap tiles */}
          {tiles.map((tile) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={tile.key}
              src={tile.url}
              alt=""
              draggable={false}
              style={{ left: tile.left, top: tile.top, width: TILE_SIZE, height: TILE_SIZE }}
              className="pointer-events-none absolute max-w-none opacity-95"
            />
          ))}

          {/* Zoom Controls */}
          <div className="absolute right-3 top-3 z-20 flex flex-col gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              aria-label={t("zoomIn")}
              disabled={view.zoom >= MAX_ZOOM}
              onClick={() => setView((v) => ({ ...v, zoom: Math.min(MAX_ZOOM, v.zoom + 1) }))}
              className="size-8 px-0 font-bold shadow"
            >
              +
            </Button>
            <Button
              size="sm"
              variant="secondary"
              aria-label={t("zoomOut")}
              disabled={view.zoom <= MIN_ZOOM}
              onClick={() => setView((v) => ({ ...v, zoom: Math.max(MIN_ZOOM, v.zoom - 1) }))}
              className="size-8 px-0 font-bold shadow"
            >
              -
            </Button>
            <Button size="sm" variant="secondary" onClick={() => selectRegion("world")} className="h-8 px-2 text-xs shadow">
              {t("reset")}
            </Button>
          </div>

          <div className="absolute bottom-3 left-3 z-10 rounded-full bg-background/90 px-3 py-1 text-xs font-medium shadow backdrop-blur">
            {t("found", { count: markers.length })}
          </div>

          <span className="pointer-events-none absolute bottom-1 right-2 z-10 rounded bg-background/75 px-1.5 py-0.5 text-[10px] text-muted">
            © OpenStreetMap
          </span>

          {mapQuery.isPending ? (
            <div className="relative z-10 flex size-full items-center justify-center bg-background/30">
              <Spinner />
            </div>
          ) : markers.length === 0 ? (
            <div className="relative z-10 flex size-full items-center justify-center p-6">
              <div className="rounded-xl bg-background/85 p-4 shadow backdrop-blur">
                <EmptyState icon={<ExploreIcon />} title={t("empty")} />
              </div>
            </div>
          ) : (
            markers.map((marker) => {
              const left = lngToWorldPx(marker.location.lng, view.zoom) - topLeftX;
              const top = latToWorldPx(marker.location.lat, view.zoom) - topLeftY;
              if (left < -30 || left > size.width + 30 || top < -30 || top > size.height + 30) return null;
              const isSelected = selected?.id === marker.id;

              return (
                <button
                  key={marker.id}
                  type="button"
                  onClick={() => setSelectedId(marker.id)}
                  style={{ left, top }}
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
