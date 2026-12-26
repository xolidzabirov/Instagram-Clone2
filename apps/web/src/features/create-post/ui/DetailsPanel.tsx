"use client";

import type { LocationSummary, UserPreview } from "@ig/shared";
import { useState, type ReactNode } from "react";
import { useCreateLocation, useLocationSearch } from "@/entities/location";
import { useUserSearch } from "@/entities/user";
import { useFormatCount, useTranslations } from "@/shared/i18n";
import { cn, useDebouncedValue } from "@/shared/lib";
import { Avatar, Button, ChevronDownIcon } from "@/shared/ui";
import type { Slide } from "../model/types";

const CAPTION_MAX = 2200;

export interface PostDetails {
  caption: string;
  location: LocationSummary | null;
  hideLikes: boolean;
  commentsDisabled: boolean;
}

interface DetailsPanelProps {
  user: { username: string; avatar: string | null };
  slides: Slide[];
  activeSlide?: Slide;
  details: PostDetails;
  pendingTagPoint: { x: number; y: number } | null;
  onCancelTagPoint: () => void;
  onAddTag: (slideId: string, taggedUser: UserPreview, point: { x: number; y: number }) => void;
  onRemoveTag: (slideId: string, userId: string) => void;
  onChange: (patch: Partial<PostDetails>) => void;
  onAltText: (id: string, text: string) => void;
  onSlideCaption: (id: string, text: string) => void;
  onSaveDraft: () => void;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-separator">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cn("flex h-12 w-full items-center justify-between px-4 text-base", open && "font-semibold")}
      >
        {title}
        <ChevronDownIcon className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

function Toggle({ title, text, checked, onChange }: { title: string; text: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer flex-col gap-2 py-2">
      <span className="flex items-center justify-between gap-4 text-base">
        {title}
        <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} className="peer sr-only" />
        <span
          aria-hidden
          className="relative h-6 w-10 shrink-0 rounded-full bg-stroke transition-colors peer-checked:bg-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-background after:shadow after:transition-[left] peer-checked:after:left-[18px]"
        />
      </span>
      <span className="text-xs text-muted">{text}</span>
    </label>
  );
}

/** Right side of the last step: caption, location, people tags, alt texts and advanced settings */
export function DetailsPanel({
  user,
  slides,
  activeSlide,
  details,
  pendingTagPoint,
  onCancelTagPoint,
  onAddTag,
  onRemoveTag,
  onChange,
  onAltText,
  onSlideCaption,
  onSaveDraft,
}: DetailsPanelProps) {
  const t = useTranslations("create");
  const formatCount = useFormatCount();
  const [locQuery, setLocQuery] = useState("");
  const debouncedLoc = useDebouncedValue(locQuery, 250);
  const locationSearch = useLocationSearch(debouncedLoc);
  const createLocation = useCreateLocation();
  const [tagQuery, setTagQuery] = useState("");
  const debouncedTag = useDebouncedValue(tagQuery, 250);
  const userSearch = useUserSearch(debouncedTag, Boolean(pendingTagPoint));

  const locations = locationSearch.data ?? [];
  const exactMatch = locations.some((loc) => loc.name.toLowerCase() === debouncedLoc.trim().toLowerCase());

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="flex items-center gap-3 px-4 pb-3 pt-4">
        <Avatar src={user.avatar} alt="" size="xs" />
        <span className="text-sm font-semibold">{user.username}</span>
      </div>
      <div className="border-b border-separator px-4 pb-2">
        <textarea
          value={details.caption}
          onChange={(event) => onChange({ caption: event.target.value })}
          maxLength={CAPTION_MAX}
          rows={5}
          placeholder={t("captionPlaceholder")}
          aria-label={t("caption")}
          className="w-full resize-none bg-transparent text-base outline-none placeholder:text-muted"
        />
        <p className="text-right text-xs text-muted">
          {formatCount(details.caption.length)}/{formatCount(CAPTION_MAX)}
        </p>
      </div>

      {pendingTagPoint && activeSlide && (
        <div className="border-b border-separator bg-hover/40 px-4 py-3">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold">
            <span>{t("tagPeople")}</span>
            <button type="button" onClick={onCancelTagPoint} className="text-muted hover:text-foreground">
              {t("tagCancel")}
            </button>
          </div>
          <input
            value={tagQuery}
            onChange={(e) => setTagQuery(e.target.value)}
            placeholder={t("tagSearchPlaceholder")}
            autoFocus
            className="mb-2 h-9 w-full rounded-md border border-separator bg-background px-2.5 text-sm outline-none focus:border-stroke"
          />
          {userSearch.data && userSearch.data.length > 0 && (
            <div className="flex max-h-36 flex-col gap-1 overflow-y-auto">
              {userSearch.data.map((candidate) => (
                <button
                  key={candidate.id}
                  type="button"
                  onClick={() => {
                    onAddTag(activeSlide.id, candidate, pendingTagPoint);
                    setTagQuery("");
                  }}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-hover"
                >
                  <Avatar src={candidate.avatar} alt={candidate.username} size="xs" />
                  <span className="truncate font-semibold">{candidate.username}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <Section title={details.location ? `📍 ${details.location.name}` : t("addLocation")}>
        {details.location ? (
          <div className="flex items-center justify-between gap-2 rounded-md border border-separator px-3 py-2 text-sm">
            <span className="truncate font-medium">
              {details.location.name}
              {details.location.city ? ` · ${details.location.city}` : ""}
            </span>
            <button
              type="button"
              onClick={() => onChange({ location: null })}
              className="shrink-0 text-xs font-semibold text-primary hover:text-link"
            >
              {t("clearLocation")}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <input
              value={locQuery}
              onChange={(e) => setLocQuery(e.target.value)}
              placeholder={t("locationPlaceholder")}
              className="h-9 w-full rounded-md border border-separator bg-transparent px-3 text-sm outline-none focus:border-stroke"
            />
            {debouncedLoc.trim() && !exactMatch && (
              <Button
                size="sm"
                variant="secondary"
                disabled={createLocation.isPending}
                onClick={() =>
                  createLocation.mutate(
                    { name: debouncedLoc.trim(), lat: 38.5598, lng: 68.787 },
                    {
                      onSuccess: (created) => {
                        onChange({ location: created });
                        setLocQuery("");
                      },
                    }
                  )
                }
              >
                {t("createLocation", { name: debouncedLoc.trim() })}
              </Button>
            )}
            <div className="flex max-h-40 flex-col gap-1 overflow-y-auto">
              {locations.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => {
                    onChange({ location: loc });
                    setLocQuery("");
                  }}
                  className="rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-hover"
                >
                  <p className="truncate font-medium">{loc.name}</p>
                  {(loc.city || loc.country) && (
                    <p className="truncate text-xs text-muted">
                      {[loc.city, loc.country].filter(Boolean).join(", ")}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </Section>

      {activeSlide?.kind === "image" && (
        <Section title={t("tagPeople")}>
          <p className="mb-2 text-xs text-muted">{t("tagPeopleHint")}</p>
          {activeSlide.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {activeSlide.tags.map((tag) => (
                <span
                  key={tag.user.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-separator px-2.5 py-1 text-xs"
                >
                  <span>@{tag.user.username}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveTag(activeSlide.id, tag.user.id)}
                    className="text-muted hover:text-danger"
                    aria-label={t("removeSlide")}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </Section>
      )}

      {slides.some((slide) => slide.kind === "image") && (
        <Section title={t("accessibility")}>
          <p className="mb-4 text-xs text-muted">{t("accessibilityText")}</p>
          <div className="flex flex-col gap-3">
            {slides.map((slide) =>
              slide.kind === "image" ? (
                <div key={slide.id} className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={slide.url} alt="" className="size-11 shrink-0 object-cover" />
                  <input
                    value={slide.altText}
                    maxLength={200}
                    onChange={(event) => onAltText(slide.id, event.target.value)}
                    placeholder={t("altPlaceholder")}
                    aria-label={t("altPlaceholder")}
                    className="h-11 min-w-0 flex-1 rounded-md border border-separator bg-transparent px-3 text-sm outline-none focus:border-stroke"
                  />
                </div>
              ) : null
            )}
          </div>
        </Section>
      )}

      <Section title={t("advanced")}>
        <Toggle
          title={t("hideLikesTitle")}
          text={t("hideLikesText")}
          checked={details.hideLikes}
          onChange={(value) => onChange({ hideLikes: value })}
        />
        <Toggle
          title={t("commentsOffTitle")}
          text={t("commentsOffText")}
          checked={details.commentsDisabled}
          onChange={(value) => onChange({ commentsDisabled: value })}
        />
      </Section>

      {slides.length > 0 && (
        <Section title={t("slideCaptions")}>
          <p className="mb-4 text-xs text-muted">{t("slideCaptionsText")}</p>
          <div className="flex flex-col gap-3">
            {slides.map((slide, position) => (
              <div key={slide.id} className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={slide.url} alt="" className="size-11 shrink-0 object-cover" />
                <input
                  value={slide.slideCaption}
                  maxLength={500}
                  onChange={(event) => onSlideCaption(slide.id, event.target.value)}
                  placeholder={t("slideCaptionPlaceholder", { index: position + 1 })}
                  aria-label={t("slideCaptionPlaceholder", { index: position + 1 })}
                  className="h-11 min-w-0 flex-1 rounded-md border border-separator bg-transparent px-3 text-sm outline-none focus:border-stroke"
                />
              </div>
            ))}
          </div>
        </Section>
      )}

      <div className="mt-auto border-t border-separator p-4">
        <Button variant="secondary" size="sm" onClick={onSaveDraft} className="w-full">
          {t("saveDraft")}
        </Button>
      </div>
    </div>
  );
}
