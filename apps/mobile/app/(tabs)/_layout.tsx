import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { usePalette } from "@/shared/config/theme";

export default function TabsLayout() {
  const palette = usePalette();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: palette.foreground,
        tabBarInactiveTintColor: palette.muted,
        tabBarStyle: {
          backgroundColor: palette.background,
          borderTopColor: palette.separator,
        },
        headerStyle: { backgroundColor: palette.background },
        headerTintColor: palette.foreground,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Главная",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "home" : "home-outline"} size={24} color={typeof color === "string" ? color : palette.foreground} />
          ),
        }}
      />
      <Tabs.Screen
        name="reels"
        options={{
          title: "Reels",
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "film" : "film-outline"} size={24} color={typeof color === "string" ? color : palette.foreground} />
          ),
        }}
      />
      <Tabs.Screen
        name="direct"
        options={{
          title: "Direct",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "paper-plane" : "paper-plane-outline"} size={24} color={typeof color === "string" ? color : palette.foreground} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: "Поиск",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "search" : "search-outline"} size={24} color={typeof color === "string" ? color : palette.foreground} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Профиль",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "person-circle" : "person-circle-outline"} size={26} color={typeof color === "string" ? color : palette.foreground} />
          ),
        }}
      />
    </Tabs>
  );
}
