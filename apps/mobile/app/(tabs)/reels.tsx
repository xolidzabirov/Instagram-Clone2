import { Ionicons } from "@expo/vector-icons";
import type { Post } from "@ig/shared";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { Dimensions, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { mobileApi } from "@/shared/api/mobileApi";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

function ReelPlayer({
  reel,
  isActive,
  onLike,
  onOpenComments,
}: {
  reel: Post;
  isActive: boolean;
  onLike: () => void;
  onOpenComments: () => void;
}) {
  const media = reel.media[0];
  const mp4 = media?.urls["mp4"] ?? "";
  const poster = media?.urls["poster"] ?? media?.urls["1080"];

  const player = useVideoPlayer(mp4, (p) => {
    p.loop = true;
  });

  useEffect(() => {
    if (!mp4) return;
    if (isActive) {
      player.play();
      void mobileApi.recordReelView(reel.id).catch(() => {});
    } else {
      player.pause();
    }
  }, [isActive, mp4, player, reel.id]);

  return (
    <View style={styles.reelContainer}>
      {mp4 ? (
        <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
      ) : poster ? (
        <Image source={poster} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : null}

      <View style={styles.overlayBottom}>
        <Text style={styles.creator}>@{reel.author.username}</Text>
        {reel.caption ? <Text style={styles.caption} numberOfLines={2}>{reel.caption}</Text> : null}
        {reel.audio && (
          <Text style={styles.audio}>♪ {reel.audio.title} · {reel.audio.artist}</Text>
        )}
      </View>

      <View style={styles.sideBar}>
        <Pressable onPress={onLike} style={styles.sideAction}>
          <Ionicons name={reel.isLiked ? "heart" : "heart-outline"} size={30} color={reel.isLiked ? "#ed4956" : "#fff"} />
          {reel.likesCount !== null && <Text style={styles.sideCount}>{reel.likesCount}</Text>}
        </Pressable>
        <Pressable onPress={onOpenComments} style={styles.sideAction}>
          <Ionicons name="chatbubble-outline" size={28} color="#fff" />
          <Text style={styles.sideCount}>{reel.commentsCount}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function ReelsTabScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [activeIndex, setActiveIndex] = useState(0);

  const reelsQuery = useInfiniteQuery({
    queryKey: ["mobile", "reels"],
    queryFn: ({ pageParam }) => mobileApi.getReels("for_you", pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
  });

  const likeMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) => mobileApi.likePost(id, next),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["mobile", "reels"] }),
  });

  const reels = reelsQuery.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <View style={styles.screen}>
      <FlatList
        data={reels}
        keyExtractor={(item) => item.id}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.y / (SCREEN_HEIGHT - 80));
          setActiveIndex(Math.max(0, idx));
        }}
        renderItem={({ item, index }) => (
          <ReelPlayer
            reel={item}
            isActive={index === activeIndex}
            onLike={() => likeMutation.mutate({ id: item.id, next: !item.isLiked })}
            onOpenComments={() => router.push({ pathname: "/post/[id]", params: { id: item.id } })}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000" },
  reelContainer: { width: "100%", height: SCREEN_HEIGHT - 80, backgroundColor: "#000", justifyContent: "flex-end" },
  overlayBottom: { padding: 16, paddingRight: 72, gap: 6 },
  creator: { color: "#fff", fontWeight: "700", fontSize: 15 },
  caption: { color: "#fff", fontSize: 13 },
  audio: { color: "rgba(255,255,255,0.85)", fontSize: 12 },
  sideBar: { position: "absolute", right: 12, bottom: 28, gap: 20, alignItems: "center" },
  sideAction: { alignItems: "center", gap: 4 },
  sideCount: { color: "#fff", fontSize: 12, fontWeight: "600" },
});
