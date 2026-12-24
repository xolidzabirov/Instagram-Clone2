import { Ionicons } from "@expo/vector-icons";
import type { FeedItem, StoryTrayItem } from "@ig/shared";
import { FlashList } from "@shopify/flash-list";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { Link, useRouter } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { mobileApi } from "@/shared/api/mobileApi";
import { usePalette } from "@/shared/config/theme";

function StoriesBar({ items }: { items: StoryTrayItem[] }) {
  const palette = usePalette();
  const router = useRouter();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.storiesRow}
      style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.separator }}
    >
      {items.map((item) => (
        <Pressable
          key={item.user.id}
          onPress={() => router.push({ pathname: "/story/[userId]", params: { userId: item.user.id } })}
          style={styles.storyItem}
        >
          <View
            style={[
              styles.storyRing,
              {
                borderColor: item.hasCloseFriends
                  ? palette.success
                  : item.hasUnseen
                    ? palette.danger
                    : palette.separator,
              },
            ]}
          >
            <Image
              source={item.user.avatar ?? undefined}
              style={[styles.storyAvatar, { backgroundColor: palette.control }]}
              contentFit="cover"
            />
          </View>
          <Text numberOfLines={1} style={[styles.storyName, { color: palette.foreground }]}>
            {item.user.username}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export default function HomeTabScreen() {
  const palette = usePalette();
  const router = useRouter();
  const queryClient = useQueryClient();

  const trayQuery = useQuery({
    queryKey: ["mobile", "stories", "tray"],
    queryFn: () => mobileApi.getStoryTray(),
  });

  const feedQuery = useInfiniteQuery({
    queryKey: ["mobile", "feed", "home"],
    queryFn: ({ pageParam }) => mobileApi.getFeed("home", pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
  });

  const likeMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) => mobileApi.likePost(id, next),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["mobile", "feed"] }),
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) => mobileApi.savePost(id, next),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["mobile", "feed"] }),
  });

  const posts: FeedItem[] = feedQuery.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <FlashList
        data={posts}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View>
            <View style={styles.topActionRow}>
              <Text style={[styles.brandTitle, { color: palette.foreground }]}>Instagram</Text>
              <Link href="/create" asChild>
                <Pressable accessibilityLabel="Создать публикацию">
                  <Ionicons name="add-circle-outline" size={26} color={palette.foreground} />
                </Pressable>
              </Link>
            </View>
            <StoriesBar items={trayQuery.data ?? []} />
          </View>
        }
        onEndReached={() => {
          if (feedQuery.hasNextPage && !feedQuery.isFetchingNextPage) {
            void feedQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        ListFooterComponent={
          feedQuery.isFetchingNextPage ? <ActivityIndicator style={{ paddingVertical: 16 }} /> : null
        }
        renderItem={({ item }) => {
          const firstMedia = item.media[0];
          const img = firstMedia?.urls["1080"] ?? firstMedia?.urls["poster"] ?? firstMedia?.urls["640"];
          return (
            <View style={[styles.card, { borderBottomColor: palette.separator }]}>
              <Pressable
                onPress={() =>
                  router.push({ pathname: "/user/[username]", params: { username: item.author.username } })
                }
                style={styles.cardHeader}
              >
                <Image
                  source={item.author.avatar ?? undefined}
                  style={[styles.avatar, { backgroundColor: palette.control }]}
                  contentFit="cover"
                />
                <Text style={[styles.username, { color: palette.foreground }]}>{item.author.username}</Text>
              </Pressable>

              {img && (
                <Pressable onPress={() => router.push({ pathname: "/post/[id]", params: { id: item.id } })}>
                  <Image
                    source={img}
                    style={[styles.postImage, { backgroundColor: palette.control }]}
                    contentFit="cover"
                    transition={200}
                  />
                </Pressable>
              )}

              <View style={styles.actions}>
                <View style={styles.leftActions}>
                  <Pressable onPress={() => likeMutation.mutate({ id: item.id, next: !item.isLiked })}>
                    <Ionicons
                      name={item.isLiked ? "heart" : "heart-outline"}
                      size={26}
                      color={item.isLiked ? palette.danger : palette.foreground}
                    />
                  </Pressable>
                  <Pressable onPress={() => router.push({ pathname: "/post/[id]", params: { id: item.id } })}>
                    <Ionicons name="chatbubble-outline" size={24} color={palette.foreground} />
                  </Pressable>
                </View>
                <Pressable onPress={() => saveMutation.mutate({ id: item.id, next: !item.isSaved })}>
                  <Ionicons
                    name={item.isSaved ? "bookmark" : "bookmark-outline"}
                    size={24}
                    color={palette.foreground}
                  />
                </Pressable>
              </View>

              <View style={styles.meta}>
                {item.likesCount !== null && (
                  <Text style={[styles.likes, { color: palette.foreground }]}>
                    Нравится: {item.likesCount}
                  </Text>
                )}
                {item.caption ? (
                  <Text style={[styles.caption, { color: palette.foreground }]}>
                    <Text style={{ fontWeight: "700" }}>{item.author.username} </Text>
                    {item.caption}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topActionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 10 },
  brandTitle: { fontSize: 24, fontWeight: "700" },
  storiesRow: { paddingHorizontal: 12, paddingVertical: 10, gap: 14 },
  storyItem: { alignItems: "center", width: 68 },
  storyRing: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, padding: 2 },
  storyAvatar: { width: "100%", height: "100%", borderRadius: 30 },
  storyName: { fontSize: 11, marginTop: 4 },
  card: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 12 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12 },
  avatar: { width: 32, height: 32, borderRadius: 16 },
  username: { fontSize: 14, fontWeight: "600" },
  postImage: { width: "100%", aspectRatio: 4 / 5 },
  actions: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 12, paddingTop: 10 },
  leftActions: { flexDirection: "row", gap: 16 },
  meta: { paddingHorizontal: 12, paddingTop: 6, gap: 4 },
  likes: { fontSize: 13, fontWeight: "600" },
  caption: { fontSize: 13, lineHeight: 18 },
});
