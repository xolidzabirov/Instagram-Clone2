import { Platform } from "react-native";

const DEFAULT_HOST =
  Platform.OS === "android" ? "http://10.0.2.2:3003" : "http://localhost:3003";

export const MOBILE_CONFIG = {
  apiOrigin: process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_HOST,
  apiPrefix: "/api/v1",
  wsNamespace: "/ws",
};

export const API_BASE_URL = `${MOBILE_CONFIG.apiOrigin}${MOBILE_CONFIG.apiPrefix}`;
export const WS_BASE_URL = `${MOBILE_CONFIG.apiOrigin}${MOBILE_CONFIG.wsNamespace}`;
