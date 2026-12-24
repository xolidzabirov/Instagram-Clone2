import { useColorScheme } from "react-native";

export const PALETTE = {
  light: {
    background: "#ffffff",
    surface: "#fafafa",
    elevated: "#ffffff",
    control: "#efefef",
    foreground: "#000000",
    muted: "#737373",
    separator: "#dbdbdb",
    primary: "#0095f6",
    danger: "#ed4956",
    success: "#1cd14f",
  },
  dark: {
    background: "#000000",
    surface: "#121212",
    elevated: "#262626",
    control: "#363636",
    foreground: "#f5f5f5",
    muted: "#a8a8a8",
    separator: "#262626",
    primary: "#0095f6",
    danger: "#ed4956",
    success: "#1cd14f",
  },
} as const;

export function usePalette() {
  const scheme = useColorScheme();
  return scheme === "dark" ? PALETTE.dark : PALETTE.light;
}
