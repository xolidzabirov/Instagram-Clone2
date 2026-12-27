import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppProviders } from "@/app/providers/AppProviders";
import { usePalette } from "@/shared/config/theme";

export default function RootLayout() {
  const palette = usePalette();

  return (
    <AppProviders>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: palette.background },
          headerTintColor: palette.foreground,
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="create" options={{ title: "Новая публикация", presentation: "modal" }} />
        <Stack.Screen name="post/[id]" options={{ title: "Публикация" }} />
        <Stack.Screen name="story/[userId]" options={{ headerShown: false, presentation: "fullScreenModal" }} />
        <Stack.Screen name="direct/[id]" options={{ title: "Чат" }} />
        <Stack.Screen name="user/[username]" options={{ title: "Профиль" }} />
        <Stack.Screen name="settings" options={{ title: "Настройки" }} />
      </Stack>
    </AppProviders>
  );
}
