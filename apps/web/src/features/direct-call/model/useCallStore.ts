"use client";

import { create } from "zustand";

export type CallType = "audio" | "video";
export type CallStatus = "idle" | "calling" | "ringing" | "connected";

export interface CallPeer {
  id: string;
  username: string;
  fullName: string;
  avatar: string | null;
}

interface StartCallRequest {
  peer: CallPeer;
  conversationId: string;
  callType: CallType;
}

interface IncomingCallPayload {
  callerId: string;
  caller: CallPeer | null;
  conversationId: string;
  callType: CallType;
  sdp: RTCSessionDescriptionInit;
}

interface CallState {
  status: CallStatus;
  callType: CallType;
  peer: CallPeer | null;
  conversationId: string | null;
  incomingOffer: RTCSessionDescriptionInit | null;
  muted: boolean;
  cameraOff: boolean;
  startedAt: number | null;
  /** Incremented when user requests an outgoing call via UI */
  outgoingNonce: number;
  outgoingRequest: StartCallRequest | null;

  startCall: (peer: CallPeer, conversationId: string, callType: CallType) => void;
  setIncomingCall: (payload: IncomingCallPayload) => void;
  setStatus: (status: CallStatus) => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  reset: () => void;
}

export const useCallStore = create<CallState>((set) => ({
  status: "idle",
  callType: "audio",
  peer: null,
  conversationId: null,
  incomingOffer: null,
  muted: false,
  cameraOff: false,
  startedAt: null,
  outgoingNonce: 0,
  outgoingRequest: null,

  startCall: (peer, conversationId, callType) =>
    set((s) => ({
      status: "calling",
      callType,
      peer,
      conversationId,
      incomingOffer: null,
      muted: false,
      cameraOff: callType === "audio",
      startedAt: null,
      outgoingNonce: s.outgoingNonce + 1,
      outgoingRequest: { peer, conversationId, callType },
    })),

  setIncomingCall: (payload) =>
    set({
      status: "ringing",
      callType: payload.callType,
      peer: payload.caller ?? {
        id: payload.callerId,
        username: "user",
        fullName: "Входящий звонок",
        avatar: null,
      },
      conversationId: payload.conversationId,
      incomingOffer: payload.sdp,
      muted: false,
      cameraOff: payload.callType === "audio",
      startedAt: null,
    }),

  setStatus: (status) =>
    set((s) => ({
      status,
      startedAt: status === "connected" && !s.startedAt ? Date.now() : s.startedAt,
    })),

  toggleMute: () => set((s) => ({ muted: !s.muted })),
  toggleCamera: () => set((s) => ({ cameraOff: !s.cameraOff })),

  reset: () =>
    set({
      status: "idle",
      callType: "audio",
      peer: null,
      conversationId: null,
      incomingOffer: null,
      muted: false,
      cameraOff: false,
      startedAt: null,
      outgoingRequest: null,
    }),
}));
