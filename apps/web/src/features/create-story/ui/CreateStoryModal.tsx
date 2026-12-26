"use client";

import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from "react";
import Image from "next/image";
import { useQueryClient } from "@tanstack/react-query";
import type { StoryAudience, StorySticker } from "@ig/shared";
import { storyApi, storyKeys } from "@/entities/story";
import { uploadMedia } from "@/shared/api";
import { cn } from "@/shared/lib";
import { Button, Modal, Spinner } from "@/shared/ui";
import { MediaIcon } from "@/shared/ui/icons";
import { useCreateStoryModal } from "../model/useCreateStoryModal";

interface DrawStroke {
  color: string;
  size: number;
  points: { x: number; y: number }[];
}

const BRUSH_COLORS = ["#ffffff", "#000000", "#ef4444", "#3b82f6", "#facc15", "#22c55e"];

async function flattenStoryImage(
  imageUrl: string,
  strokes: DrawStroke[],
  overlayText: string,
  textColor: string
): Promise<File> {
  const img = new window.Image();
  img.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Cannot read image"));
    img.src = imageUrl;
  });

  const width = 1080;
  const height = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, width, height);

  const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  ctx.drawImage(img, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    if (stroke.points.length < 2) continue;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.size * 3;
    ctx.beginPath();
    ctx.moveTo(stroke.points[0]!.x * width, stroke.points[0]!.y * height);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i]!.x * width, stroke.points[i]!.y * height);
    }
    ctx.stroke();
  }

  if (overlayText.trim()) {
    ctx.font = "bold 54px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lines = overlayText.trim().split("\n").slice(0, 5);
    const startY = height * 0.48 - ((lines.length - 1) * 68) / 2;
    for (let i = 0; i < lines.length; i++) {
      const y = startY + i * 68;
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      const metrics = ctx.measureText(lines[i]!);
      ctx.fillRect(width / 2 - metrics.width / 2 - 20, y - 34, metrics.width + 40, 68);
      ctx.fillStyle = textColor;
      ctx.fillText(lines[i]!, width / 2, y);
    }
  }

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))), "image/jpeg", 0.9)
  );
  return new File([blob], "story.jpg", { type: "image/jpeg" });
}

export function CreateStoryModal() {
  const { isOpen, close } = useCreateStoryModal();
  const queryClient = useQueryClient();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [audience, setAudience] = useState<StoryAudience>("ALL");
  const [tool, setTool] = useState<"none" | "draw" | "text" | "sticker">("none");
  const [brushColor, setBrushColor] = useState("#ffffff");
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [overlayText, setOverlayText] = useState("");
  const [stickers, setStickers] = useState<StorySticker[]>([]);
  const [stickerType, setStickerType] = useState<StorySticker["type"]>("location");
  const [stickerValue, setStickerValue] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setAudience("ALL");
    setTool("none");
    setStrokes([]);
    setOverlayText("");
    setStickers([]);
    setStickerValue("");
    setIsUploading(false);
    setProgress(0);
    setError(null);
  };

  const handleClose = () => {
    if (isUploading) return;
    reset();
    close();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setError("Поддерживаются только изображения и видео");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setStrokes([]);
    setOverlayText("");
    setStickers([]);
    setTool("none");
    setError(null);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of strokes) {
      if (stroke.points.length < 2) continue;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.beginPath();
      ctx.moveTo(stroke.points[0]!.x * canvas.width, stroke.points[0]!.y * canvas.height);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i]!.x * canvas.width, stroke.points[i]!.y * canvas.height);
      }
      ctx.stroke();
    }
  }, [strokes, previewUrl]);

  const toCanvasPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handleDrawStart = (e: PointerEvent<HTMLCanvasElement>) => {
    if (tool !== "draw") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = toCanvasPoint(e);
    setStrokes((prev) => [...prev, { color: brushColor, size: 5, points: [pt, pt] }]);
  };

  const handleDrawMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || tool !== "draw") return;
    const pt = toCanvasPoint(e);
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      const last = copy[copy.length - 1]!;
      copy[copy.length - 1] = { ...last, points: [...last.points, pt] };
      return copy;
    });
  };

  const handleDrawEnd = () => {
    drawingRef.current = false;
  };

  const addSticker = () => {
    const val = stickerValue.trim();
    if (!val) return;
    const yOffset = Math.min(0.82, 0.25 + stickers.length * 0.1);
    const sticker: StorySticker =
      stickerType === "link"
        ? { type: "link", text: val, url: val.startsWith("http") ? val : `https://${val}`, x: 0.5, y: yOffset }
        : { type: stickerType, text: val.replace(/^[@#]/, ""), x: 0.5, y: yOffset };
    setStickers((prev) => [...prev, sticker]);
    setStickerValue("");
    setTool("none");
  };

  const handlePublish = async () => {
    if (!selectedFile || !previewUrl) return;

    try {
      setIsUploading(true);
      setError(null);

      const isImage = selectedFile.type.startsWith("image/");
      const hasEdits = strokes.length > 0 || overlayText.trim().length > 0;
      const fileToUpload =
        isImage && hasEdits ? await flattenStoryImage(previewUrl, strokes, overlayText, brushColor) : selectedFile;

      const media = await uploadMedia(fileToUpload, "STORY", (p) => setProgress(p));

      await storyApi.create({
        mediaId: media.id,
        audience,
        stickers,
      });

      await queryClient.invalidateQueries({ queryKey: storyKeys.all });
      handleClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Не удалось опубликовать историю";
      setError(msg);
      setIsUploading(false);
    }
  };

  const isVideo = selectedFile?.type.startsWith("video/");

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      title="Создать историю"
      size="sm"
      closeLabel="Закрыть"
      closeOnBackdrop={!isUploading}
    >
      <div className="p-4 flex flex-col items-center gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={handleFileChange}
        />

        {!previewUrl ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="w-full aspect-[9/16] max-h-[360px] border-2 border-dashed border-separator rounded-2xl flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-primary/50 transition-colors bg-secondary/20"
          >
            <div className="size-14 rounded-full bg-secondary flex items-center justify-center">
              <MediaIcon className="size-8 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground text-center px-4">
              Выберите фото или видео для истории
            </p>
            <Button size="sm" variant="secondary" type="button">
              Выбрать с устройства
            </Button>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center gap-3">
            {/* Toolbar: Draw / Text / Stickers */}
            <div className="flex w-full items-center justify-between gap-1.5">
              {!isVideo && (
                <>
                  <button
                    type="button"
                    onClick={() => setTool((t) => (t === "draw" ? "none" : "draw"))}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                      tool === "draw" ? "border-primary bg-primary/15 text-primary" : "border-separator hover:bg-hover"
                    )}
                  >
                    ✏️ Рисовать
                  </button>
                  <button
                    type="button"
                    onClick={() => setTool((t) => (t === "text" ? "none" : "text"))}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                      tool === "text" ? "border-primary bg-primary/15 text-primary" : "border-separator hover:bg-hover"
                    )}
                  >
                    Aa Текст
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setTool((t) => (t === "sticker" ? "none" : "sticker"))}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                  tool === "sticker" ? "border-primary bg-primary/15 text-primary" : "border-separator hover:bg-hover"
                )}
              >
                ✨ Стикер
              </button>
              {strokes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                  className="ml-auto text-xs text-muted hover:text-foreground"
                >
                  Отменить мазок
                </button>
              )}
            </div>

            {tool === "draw" && !isVideo && (
              <div className="flex w-full items-center justify-center gap-2 py-1">
                {BRUSH_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setBrushColor(color)}
                    style={{ backgroundColor: color }}
                    className={cn(
                      "size-6 rounded-full border-2 transition-transform",
                      brushColor === color ? "scale-125 border-primary" : "border-separator"
                    )}
                    aria-label={color}
                  />
                ))}
              </div>
            )}

            {tool === "text" && !isVideo && (
              <div className="w-full space-y-1.5">
                <input
                  value={overlayText}
                  onChange={(e) => setOverlayText(e.target.value)}
                  maxLength={80}
                  placeholder="Текст поверх истории…"
                  className="h-9 w-full rounded-lg border border-separator bg-transparent px-3 text-sm outline-none focus:border-stroke"
                />
                <div className="flex justify-center gap-2">
                  {BRUSH_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setBrushColor(color)}
                      style={{ backgroundColor: color }}
                      className={cn(
                        "size-5 rounded-full border",
                        brushColor === color ? "scale-125 border-primary" : "border-separator"
                      )}
                      aria-label={color}
                    />
                  ))}
                </div>
              </div>
            )}

            {tool === "sticker" && (
              <div className="w-full space-y-2 rounded-lg border border-separator p-2.5">
                <div className="flex gap-1">
                  {(["location", "mention", "hashtag", "link"] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setStickerType(kind)}
                      className={cn(
                        "flex-1 rounded px-2 py-1 text-[11px] font-semibold",
                        stickerType === kind ? "bg-foreground text-background" : "bg-control text-foreground"
                      )}
                    >
                      {kind === "location" ? "📍 Место" : kind === "mention" ? "@ Ник" : kind === "hashtag" ? "# Тег" : "🔗 Ссылка"}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <input
                    value={stickerValue}
                    onChange={(e) => setStickerValue(e.target.value)}
                    placeholder={stickerType === "link" ? "https://..." : "Текст стикера…"}
                    className="h-8 flex-1 rounded border border-separator bg-transparent px-2 text-xs outline-none"
                  />
                  <Button size="sm" type="button" onClick={addSticker}>
                    Добавить
                  </Button>
                </div>
              </div>
            )}

            {/* 9:16 Live Preview */}
            <div className="relative w-full aspect-[9/16] max-h-[340px] rounded-2xl overflow-hidden bg-black shadow-inner">
              {isVideo ? (
                <video src={previewUrl} className="size-full object-contain" autoPlay muted loop playsInline />
              ) : (
                <>
                  <Image src={previewUrl} alt="Preview" fill className="object-contain" unoptimized />
                  <canvas
                    ref={canvasRef}
                    width={360}
                    height={640}
                    onPointerDown={handleDrawStart}
                    onPointerMove={handleDrawMove}
                    onPointerUp={handleDrawEnd}
                    onPointerCancel={handleDrawEnd}
                    className={cn(
                      "absolute inset-0 size-full z-10 touch-none",
                      tool === "draw" ? "cursor-crosshair" : "pointer-events-none"
                    )}
                  />
                  {overlayText.trim() && (
                    <div
                      style={{ color: brushColor }}
                      className="pointer-events-none absolute inset-x-4 top-1/2 z-15 -translate-y-1/2 text-center text-base font-bold drop-shadow"
                    >
                      <span className="rounded bg-black/55 px-2.5 py-1">{overlayText}</span>
                    </div>
                  )}
                </>
              )}

              {stickers.map((s, idx) => (
                <button
                  key={`${s.type}-${idx}`}
                  type="button"
                  onClick={() => setStickers((prev) => prev.filter((_, i) => i !== idx))}
                  style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}
                  title="Нажмите чтобы удалить стикер"
                  className="absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm"
                >
                  {s.type === "mention" && `@${s.text}`}
                  {s.type === "hashtag" && `#${s.text}`}
                  {s.type === "location" && `📍 ${s.text}`}
                  {s.type === "link" && `🔗 ${s.text}`}
                </button>
              ))}
            </div>

            {/* Audience selection */}
            <div className="w-full flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Аудитория</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAudience("ALL")}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                    audience === "ALL"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-separator hover:bg-hover text-foreground"
                  }`}
                >
                  Все
                </button>
                <button
                  type="button"
                  onClick={() => setAudience("CLOSE_FRIENDS")}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                    audience === "CLOSE_FRIENDS"
                      ? "border-success bg-success/10 text-success"
                      : "border-separator hover:bg-hover text-foreground"
                  }`}
                >
                  Близкие друзья
                </button>
              </div>
            </div>

            {error && <p className="text-xs text-danger text-center">{error}</p>}

            {isUploading && (
              <div className="w-full flex flex-col gap-1 items-center">
                <div className="w-full h-1.5 bg-separator rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-150"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Загрузка... {Math.round(progress * 100)}%
                </span>
              </div>
            )}

            <div className="w-full flex gap-2 pt-1">
              <Button
                variant="secondary"
                className="flex-1"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                Изменить
              </Button>
              <Button className="flex-1" disabled={isUploading} onClick={handlePublish}>
                {isUploading ? <Spinner className="size-4" /> : "Поделиться"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
