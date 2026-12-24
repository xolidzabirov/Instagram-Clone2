import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { mobileApi } from "@/shared/api/mobileApi";

export default function StoryViewerScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const router = useRouter();
  const [index, setIndex] = useState(0);

  const query = useQuery({
    queryKey: ["mobile", "user-stories", userId],
    queryFn: () => mobileApi.getUserStories(userId),
    enabled: Boolean(userId),
  });

  const stories = query.data ?? [];
  const current = stories[index];

  useEffect(() => {
    if (current) {
      void mobileApi.viewStory(current.id).catch(() => {});
    }
  }, [current]);

  const goNext = () => {
    if (index + 1 < stories.length) setIndex((i) => i + 1);
    else router.back();
  };

  const goPrev = () => {
    if (index > 0) setIndex((i) => i - 1);
  };

  const swipeDown = Gesture.Pan()
    .runOnJS(true)
    .onEnd((e) => {
      if (e.translationY > 80) router.back();
    });

  if (query.isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  if (!current) {
    return (
      <View style={styles.center}>
        <Text style={{ color: "#fff" }}>Историй пока нет</Text>
      </View>
    );
  }

  const img = current.media.urls["1080"] ?? current.media.urls["poster"] ?? current.media.urls["640"];

  return (
    <GestureDetector gesture={swipeDown}>
      <View style={styles.root}>
        {img && <Image source={img} style={StyleSheet.absoluteFill} contentFit="cover" />}

        <View style={styles.progressRow}>
          {stories.map((s, i) => (
            <View
              key={s.id}
              style={[
                styles.progressBar,
                { backgroundColor: i <= index ? "#fff" : "rgba(255,255,255,0.35)" },
              ]}
            />
          ))}
        </View>

        <View style={styles.header}>
          <Text style={styles.username}>@{current.author.username}</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>

        <View style={styles.tapZones}>
          <Pressable style={{ flex: 1 }} onPress={goPrev} />
          <Pressable style={{ flex: 2 }} onPress={goNext} />
        </View>

        <View style={styles.reactions}>
          {["❤️", "🔥", "👏", "😂"].map((emoji) => (
            <Pressable
              key={emoji}
              onPress={() => void mobileApi.reactStory(current.id, emoji).catch(() => {})}
              style={styles.reactionBtn}
            >
              <Text style={{ fontSize: 24 }}>{emoji}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  center: { flex: 1, backgroundColor: "#000", alignItems: "center", justifyContent: "center" },
  progressRow: { flexDirection: "row", gap: 4, paddingTop: 52, paddingHorizontal: 10 },
  progressBar: { flex: 1, height: 2.5, borderRadius: 2 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 14, paddingTop: 12 },
  username: { color: "#fff", fontWeight: "700", fontSize: 15 },
  close: { color: "#fff", fontSize: 22, paddingHorizontal: 8 },
  tapZones: { flex: 1, flexDirection: "row" },
  reactions: { flexDirection: "row", justifyContent: "space-around", paddingBottom: 32, paddingHorizontal: 20 },
  reactionBtn: { padding: 8 },
});
