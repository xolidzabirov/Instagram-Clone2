"use client";

import { io, type Socket } from "socket.io-client";
import { getAccessToken } from "./http";

let socketInstance: Socket | null = null;

const SOCKET_BASE = process.env.NEXT_PUBLIC_SOCKET_URL?.replace(/\/+$/, "") ?? "";

export function getSocket(): Socket {
  if (!socketInstance) {
    const token = getAccessToken();
    socketInstance = io(`${SOCKET_BASE}/ws`, {
      transports: ["websocket"],
      auth: { token },
      autoConnect: false,
    });
  }
  return socketInstance;
}

export function connectSocket(): Socket {
  const socket = getSocket();
  const token = getAccessToken();
  if (token) {
    socket.auth = { token };
    if (!socket.connected) {
      socket.connect();
    }
  }
  return socket;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
