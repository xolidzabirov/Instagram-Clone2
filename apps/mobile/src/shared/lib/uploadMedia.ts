import { mobileApi } from "@/shared/api/mobileApi";

export interface LocalMediaAsset {
  uri: string;
  mimeType?: string;
  fileSize?: number;
  type?: "image" | "video";
}

export async function uploadMobileMedia(
  asset: LocalMediaAsset,
  purpose: "POST" | "REEL" | "STORY" | "AVATAR"
): Promise<string> {
  const isVideo = asset.type === "video" || asset.mimeType?.startsWith("video/");
  const mime = asset.mimeType ?? (isVideo ? "video/mp4" : "image/jpeg");
  const sizeBytes = asset.fileSize ?? 512_000;

  const { mediaId, uploadUrl } = await mobileApi.presignUpload({
    purpose,
    type: isVideo ? "VIDEO" : "IMAGE",
    mime,
    sizeBytes,
  });

  const fileRes = await fetch(asset.uri);
  const blob = await fileRes.blob();

  const uploadRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": mime },
    body: blob,
  });
  if (!uploadRes.ok) {
    throw new Error("Upload failed");
  }

  await mobileApi.confirmUpload(mediaId);

  for (let i = 0; i < 30; i++) {
    const status = await mobileApi.getMediaStatus(mediaId);
    if (status.status === "READY") return mediaId;
    if (status.status === "FAILED") throw new Error("Media processing failed");
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  return mediaId;
}
