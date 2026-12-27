import type { AuthResponse, CurrentUser } from "@ig/shared";
import { create } from "zustand";
import {
  loadRefreshToken,
  registerAuthLostHandler,
  saveRefreshToken,
  setAccessToken,
} from "@/shared/api/http";
import { mobileApi } from "@/shared/api/mobileApi";
import { connectSocket, disconnectSocket } from "@/shared/api/socket";

interface SessionState {
  user: CurrentUser | null;
  status: "loading" | "authed" | "guest";
  bootstrap: () => Promise<void>;
  applyAuth: (auth: AuthResponse) => Promise<void>;
  setUser: (user: CurrentUser) => void;
  signOut: () => Promise<void>;
}

export const useSessionStore = create<SessionState>((set) => ({
  user: null,
  status: "loading",

  bootstrap: async () => {
    registerAuthLostHandler(() => {
      disconnectSocket();
      set({ user: null, status: "guest" });
    });

    const rt = await loadRefreshToken();
    if (!rt) {
      set({ user: null, status: "guest" });
      return;
    }

    try {
      const auth = await mobileApi.refresh(rt);
      setAccessToken(auth.accessToken);
      if (auth.refreshToken) await saveRefreshToken(auth.refreshToken);
      connectSocket(auth.accessToken);
      set({ user: auth.user, status: "authed" });
    } catch {
      setAccessToken(null);
      await saveRefreshToken(null);
      set({ user: null, status: "guest" });
    }
  },

  applyAuth: async (auth) => {
    setAccessToken(auth.accessToken);
    if (auth.refreshToken) {
      await saveRefreshToken(auth.refreshToken);
    }
    connectSocket(auth.accessToken);
    set({ user: auth.user, status: "authed" });
  },

  setUser: (user) => set({ user }),

  signOut: async () => {
    try {
      await mobileApi.logout();
    } catch {
      // ignore network failure during signout
    }
    setAccessToken(null);
    await saveRefreshToken(null);
    disconnectSocket();
    set({ user: null, status: "guest" });
  },
}));
