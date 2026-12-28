"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Modal, Spinner, toast } from "@/shared/ui";

interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onSendFile: (file: File) => Promise<void>;
}

const MAX_VIDEO_SECONDS = 60;

export function CameraCaptureModal({ open, onClose, onSendFile }: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [preview, setPreview] = useState<{ url: string; file: File; kind: "image" | "video" } | null>(null);
  const [sending, setSending] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopCamera = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    if (!open) return;
    let active = true;

    async function init() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraError("Камера не поддерживается в этом браузере.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: true,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        if (active) setCameraError("Нет доступа к камере или микрофону.");
      }
    }

    void init();
    return () => {
      active = false;
      stopCamera();
    };
  }, [open]);

  const handleClose = () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    stopCamera();
    onClose();
  };

  const handleSnapPhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
        const url = URL.createObjectURL(file);
        setPreview({ url, file, kind: "image" });
      },
      "image/jpeg",
      0.92
    );
  };

  const stopRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
  };

  const handleStartVideo = () => {
    const stream = streamRef.current;
    if (!stream) return;
    chunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported("video/webm") ? "video/webm" : "";
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    recorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeType || "video/webm" });
      if (blob.size === 0) return;
      const file = new File([blob], `camera-${Date.now()}.webm`, { type: blob.type });
      const url = URL.createObjectURL(file);
      setPreview({ url, file, kind: "video" });
    };

    recorder.start();
    setRecording(true);
    setSeconds(0);
    timerRef.current = setInterval(() => {
      setSeconds((prev) => {
        if (prev + 1 >= MAX_VIDEO_SECONDS) {
          stopRecording();
          return MAX_VIDEO_SECONDS;
        }
        return prev + 1;
      });
    }, 1000);
  };

  const handleSend = async () => {
    if (!preview) return;
    try {
      setSending(true);
      await onSendFile(preview.file);
      handleClose();
    } catch {
      toast.error("Не удалось отправить запись");
    } finally {
      setSending(false);
    }
  };

  const handleRetake = () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    setPreview(null);
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title="Камера Direct" size="md" closeLabel="Закрыть">
      <div className="p-4 flex flex-col gap-4">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-black flex items-center justify-center">
          {cameraError ? (
            <p className="px-6 text-center text-sm text-white/80">{cameraError}</p>
          ) : preview ? (
            preview.kind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview.url} alt="Предпросмотр" className="h-full w-full object-contain" />
            ) : (
              <video src={preview.url} controls autoPlay className="h-full w-full object-contain" />
            )
          ) : (
            <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
          )}

          {recording && (
            <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white">
              <span className="size-2 rounded-full bg-rose-500 animate-pulse" />
              <span>
                {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} / 1:00
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-3">
          {preview ? (
            <>
              <Button variant="secondary" onClick={handleRetake} disabled={sending}>
                Переснять
              </Button>
              <Button onClick={() => void handleSend()} disabled={sending}>
                {sending ? <Spinner className="size-4" /> : "Отправить в чат"}
              </Button>
            </>
          ) : recording ? (
            <Button variant="danger" onClick={stopRecording}>
              Остановить запись
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={handleSnapPhoto} disabled={Boolean(cameraError)}>
                Сделать фото
              </Button>
              <Button onClick={handleStartVideo} disabled={Boolean(cameraError)}>
                Записать видео
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
