import axios, { isAxiosError, type InternalAxiosRequestConfig } from "axios";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { API_BASE_URL } from "../config/env";

const REFRESH_KEY = "ig_mobile_rt";

let accessToken: string | null = null;
let onAuthLost: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function registerAuthLostHandler(handler: () => void) {
  onAuthLost = handler;
}

export async function saveRefreshToken(token: string | null) {
  if (Platform.OS === "web") {
    if (token) globalThis.localStorage?.setItem(REFRESH_KEY, token);
    else globalThis.localStorage?.removeItem(REFRESH_KEY);
    return;
  }
  if (token) {
    await SecureStore.setItemAsync(REFRESH_KEY, token);
  } else {
    await SecureStore.deleteItemAsync(REFRESH_KEY);
  }
}

export async function loadRefreshToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    return globalThis.localStorage?.getItem(REFRESH_KEY) ?? null;
  }
  return SecureStore.getItemAsync(REFRESH_KEY);
}

export const mobileHttp = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: {
    "X-Client": "mobile",
  },
});

mobileHttp.interceptors.request.use((config) => {
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

let refreshingPromise: Promise<string | null> | null = null;

async function performRefresh(): Promise<string | null> {
  const rt = await loadRefreshToken();
  if (!rt) return null;
  try {
    const res = await axios.post<{ accessToken: string; refreshToken?: string }>(
      `${API_BASE_URL}/auth/refresh`,
      { refreshToken: rt },
      { headers: { "X-Client": "mobile" } }
    );
    accessToken = res.data.accessToken;
    if (res.data.refreshToken) {
      await saveRefreshToken(res.data.refreshToken);
    }
    return accessToken;
  } catch {
    accessToken = null;
    await saveRefreshToken(null);
    onAuthLost?.();
    return null;
  }
}

type RetryableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

mobileHttp.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!isAxiosError(error) || error.response?.status !== 401 || !error.config) {
      return Promise.reject(error);
    }
    const config = error.config as RetryableConfig;
    if (config._retried || config.url?.includes("/auth/")) {
      return Promise.reject(error);
    }
    config._retried = true;
    refreshingPromise ??= performRefresh().finally(() => {
      refreshingPromise = null;
    });
    const nextToken = await refreshingPromise;
    if (!nextToken) {
      return Promise.reject(error);
    }
    config.headers.Authorization = `Bearer ${nextToken}`;
    return mobileHttp.request(config);
  }
);
