"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@/entities/session";
import { getSocket } from "@/shared/api";
import { Avatar, Button, toast } from "@/shared/ui";
import {
  MicIcon,
  MicOffIcon,
  PhoneHangupIcon,
  PhoneIcon,
  VideoCallIcon,
  VideoOffIcon,
} from "@/shared/ui/icons";
import { useCallStore, type CallPeer } from "../model/useCallStore";

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

function formatDuration(sec: number): string {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function CallOverlay() {
  const sessionUser = useSession();
  const status = useCallStore((s) => s.status);
  const callType = useCallStore((s) => s.callType);
  const peer = useCallStore((s) => s.peer);
  const conversationId = useCallStore((s) => s.conversationId);
  const incomingOffer = useCallStore((s) => s.incomingOffer);
  const muted = useCallStore((s) => s.muted);
  const cameraOff = useCallStore((s) => s.cameraOff);
  const startedAt = useCallStore((s) => s.startedAt);
  const outgoingNonce = useCallStore((s) => s.outgoingNonce);
  const outgoingRequest = useCallStore((s) => s.outgoingRequest);
  const setIncomingCall = useCallStore((s) => s.setIncomingCall);
  const setStatus = useCallStore((s) => s.setStatus);
  const toggleMute = useCallStore((s) => s.toggleMute);
  const toggleCamera = useCallStore((s) => s.toggleCamera);
  const reset = useCallStore((s) => s.reset);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const cleanupMedia = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) track.stop();
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setElapsedSec(0);
  }, []);

  const endCurrentCall = useCallback(
    (reason = "hangup") => {
      const state = useCallStore.getState();
      if (state.peer && state.conversationId) {
        const socket = getSocket();
        if (socket.connected) {
          socket.emit("call:end", {
            targetUserId: state.peer.id,
            conversationId: state.conversationId,
            reason,
          });
        }
      }
      cleanupMedia();
      reset();
    },
    [cleanupMedia, reset]
  );

  const createPeerConnection = useCallback(
    (targetUserId: string, convId: string) => {
      const pc = new RTCPeerConnection(ICE_SERVERS);
      const remote = new MediaStream();
      remoteStreamRef.current = remote;

      pc.ontrack = (ev) => {
        for (const stream of ev.streams) {
          for (const track of stream.getTracks()) {
            remote.addTrack(track);
          }
        }
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remote;
        }
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          getSocket().emit("call:ice-candidate", {
            targetUserId,
            conversationId: convId,
            candidate: ev.candidate,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          setStatus("connected");
        } else if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          cleanupMedia();
          reset();
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [cleanupMedia, reset, setStatus]
  );

  // Trigger outgoing call whenever outgoingNonce increments
  useEffect(() => {
    if (!outgoingRequest || outgoingNonce === 0) return;
    let cancelled = false;

    async function runOutgoing() {
      if (!outgoingRequest) return;
      try {
        if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
          toast.error("Камера или микрофон недоступны в этом браузере.");
          reset();
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: outgoingRequest.callType === "video",
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;

        const pc = createPeerConnection(outgoingRequest.peer.id, outgoingRequest.conversationId);
        for (const track of stream.getTracks()) pc.addTrack(track, stream);

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        getSocket().emit("call:offer", {
          targetUserId: outgoingRequest.peer.id,
          conversationId: outgoingRequest.conversationId,
          callType: outgoingRequest.callType,
          sdp: offer,
          caller: sessionUser
            ? {
                id: sessionUser.id,
                username: sessionUser.username,
                fullName: sessionUser.fullName,
                avatar: sessionUser.avatar,
              }
            : null,
        });
      } catch {
        toast.error("Нет доступа к микрофону или камере.");
        cleanupMedia();
        reset();
      }
    }

    void runOutgoing();
    return () => {
      cancelled = true;
    };
  }, [outgoingNonce, outgoingRequest, sessionUser, createPeerConnection, cleanupMedia, reset]);

  // Global Socket.IO signaling listeners
  useEffect(() => {
    if (!sessionUser) return;
    const socket = getSocket();

    const onIncoming = (data: {
      callerId: string;
      caller: CallPeer | null;
      conversationId: string;
      callType: "audio" | "video";
      sdp: RTCSessionDescriptionInit;
    }) => {
      const curr = useCallStore.getState();
      if (curr.status !== "idle") {
        socket.emit("call:end", {
          targetUserId: data.callerId,
          conversationId: data.conversationId,
          reason: "busy",
        });
        return;
      }
      setIncomingCall(data);
    };

    const onAnswered = async (data: {
      responderId: string;
      conversationId: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      const pc = pcRef.current;
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
      setStatus("connected");
    };

    const onIce = async (data: { candidate: RTCIceCandidateInit }) => {
      const pc = pcRef.current;
      if (pc && data.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => undefined);
      }
    };

    const onEnded = (data: { reason?: string }) => {
      if (data?.reason === "offline") toast("Пользователь сейчас не в сети.");
      else if (data?.reason === "decline") toast("Вызов отклонён.");
      else if (data?.reason === "busy") toast("Абонент сейчас разговаривает.");
      cleanupMedia();
      reset();
    };

    socket.on("call:incoming", onIncoming);
    socket.on("call:answered", onAnswered);
    socket.on("call:ice-candidate", onIce);
    socket.on("call:ended", onEnded);

    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:answered", onAnswered);
      socket.off("call:ice-candidate", onIce);
      socket.off("call:ended", onEnded);
    };
  }, [sessionUser, setIncomingCall, setStatus, cleanupMedia, reset]);

  // Call duration timer
  useEffect(() => {
    if (status !== "connected" || !startedAt) return;
    const id = setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [status, startedAt]);

  // Apply mute & camera states to local tracks
  useEffect(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    for (const track of stream.getAudioTracks()) track.enabled = !muted;
    for (const track of stream.getVideoTracks()) track.enabled = !cameraOff;
  }, [muted, cameraOff]);

  const handleAccept = async () => {
    if (!peer || !conversationId || !incomingOffer) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === "video",
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;

      const pc = createPeerConnection(peer.id, conversationId);
      for (const track of stream.getTracks()) pc.addTrack(track, stream);

      await pc.setRemoteDescription(new RTCSessionDescription(incomingOffer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      getSocket().emit("call:answer", {
        targetUserId: peer.id,
        conversationId,
        sdp: answer,
      });
      setStatus("connected");
    } catch {
      toast.error("Нет доступа к микрофону или камере.");
      endCurrentCall("decline");
    }
  };

  if (status === "idle" || !peer) return null;

  return (
    <div
      role="dialog"
      aria-label="Звонок"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
    >
      <div className="relative flex w-full max-w-md flex-col items-center justify-between overflow-hidden rounded-2xl border border-white/15 bg-neutral-900 p-6 text-white shadow-2xl min-h-[420px]">
        {/* Remote video background when connected in video call */}
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={
            callType === "video" && status === "connected"
              ? "absolute inset-0 h-full w-full object-cover"
              : "hidden"
          }
        />

        {/* Local video PiP */}
        {callType === "video" && (
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="absolute right-4 top-4 z-10 h-32 w-24 rounded-xl border border-white/25 bg-black object-cover shadow-lg"
          />
        )}

        {/* Header info */}
        <div className="relative z-10 flex flex-col items-center gap-3 mt-6 text-center">
          {!(callType === "video" && status === "connected") && (
            <Avatar src={peer.avatar} alt={peer.username} size="xl" />
          )}
          <div>
            <p className="text-lg font-semibold">{peer.fullName || peer.username}</p>
            <p className="text-xs text-white/75 mt-1">
              {status === "ringing" &&
                (callType === "video" ? "Входящий видеозвонок…" : "Входящий аудиозвонок…")}
              {status === "calling" && "Вызов…"}
              {status === "connected" && formatDuration(elapsedSec)}
            </p>
          </div>
        </div>

        {/* Call action controls */}
        <div className="relative z-10 flex items-center gap-4 mt-8">
          {status === "ringing" ? (
            <>
              <Button
                variant="danger"
                onClick={() => endCurrentCall("decline")}
                className="rounded-full size-14 p-0 flex items-center justify-center"
                aria-label="Отклонить"
              >
                <PhoneHangupIcon className="size-6" />
              </Button>
              <Button
                onClick={() => void handleAccept()}
                className="rounded-full size-14 p-0 bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center"
                aria-label="Ответить"
              >
                {callType === "video" ? <VideoCallIcon className="size-6" /> : <PhoneIcon className="size-6" />}
              </Button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? "Включить микрофон" : "Выключить микрофон"}
                className="flex size-12 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors"
              >
                {muted ? <MicOffIcon className="size-5" /> : <MicIcon className="size-5" />}
              </button>

              {callType === "video" && (
                <button
                  type="button"
                  onClick={toggleCamera}
                  aria-label={cameraOff ? "Включить камеру" : "Выключить камеру"}
                  className="flex size-12 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors"
                >
                  {cameraOff ? <VideoOffIcon className="size-5" /> : <VideoCallIcon className="size-5" />}
                </button>
              )}

              <button
                type="button"
                onClick={() => endCurrentCall("hangup")}
                aria-label="Завершить вызов"
                className="flex size-12 items-center justify-center rounded-full bg-danger text-white hover:opacity-90 transition-opacity"
              >
                <PhoneHangupIcon className="size-5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
