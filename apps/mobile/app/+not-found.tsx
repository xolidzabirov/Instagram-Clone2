import { Link, Stack } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { usePalette } from "@/shared/config/theme";

export default function NotFoundScreen() {
  const palette = usePalette();
  return (
    <>
      <Stack.Screen options={{ title: "Страница не найдена" }} />
      <View style={[styles.container, { backgroundColor: palette.background }]}>
        <Text style={[styles.title, { color: palette.foreground }]}>Страница не найдена</Text>
        <Link href="/(tabs)" style={styles.link}>
          <Text style={{ color: palette.primary, fontSize: 15, fontWeight: "600" }}>На главную</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  title: { fontSize: 20, fontWeight: "700" },
  link: { marginTop: 15, paddingVertical: 10 },
});
