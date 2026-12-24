import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { mobileApi } from "@/shared/api/mobileApi";
import { usePalette } from "@/shared/config/theme";

export default function ExploreTabScreen() {
  const palette = usePalette();
  const router = useRouter();
  const [query, setQuery] = useState("");

  const exploreQuery = useInfiniteQuery({
    queryKey: ["mobile", "explore"],
    queryFn: ({ pageParam }) => mobileApi.getExplore(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
  });

  const searchQuery = useQuery({
    queryKey: ["mobile", "search", query],
    queryFn: () => mobileApi.search(query.trim()),
    enabled: query.trim().length > 0,
  });

  const exploreItems = exploreQuery.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <View style={styles.searchWrap}>
        <TextInput
          placeholder="Поиск"
          placeholderTextColor={palette.muted}
          value={query}
          onChangeText={setQuery}
          style={[styles.searchInput, { backgroundColor: palette.control, color: palette.foreground }]}
        />
      </View>

      {query.trim().length > 0 ? (
        <FlatList
          data={searchQuery.data?.users ?? []}
          keyExtractor={(u) => u.id}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push({ pathname: "/user/[username]", params: { username: item.username } })}
              style={styles.userRow}
            >
              <Image
                source={item.avatar ?? undefined}
                style={[styles.userAvatar, { backgroundColor: palette.control }]}
                contentFit="cover"
              />
              <View>
                <Text style={{ color: palette.foreground, fontWeight: "600" }}>{item.username}</Text>
                <Text style={{ color: palette.muted, fontSize: 12 }}>{item.fullName}</Text>
              </View>
            </Pressable>
          )}
        />
      ) : (
        <FlatList
          data={exploreItems}
          numColumns={3}
          keyExtractor={(item) => item.post.id}
          onEndReached={() => {
            if (exploreQuery.hasNextPage && !exploreQuery.isFetchingNextPage) {
              void exploreQuery.fetchNextPage();
            }
          }}
          renderItem={({ item }) => {
            const m = item.post.media[0];
            const thumb = m?.urls["640"] ?? m?.urls["poster"] ?? m?.urls["1080"];
            return (
              <Pressable
                onPress={() => router.push({ pathname: "/post/[id]", params: { id: item.post.id } })}
                style={styles.tile}
              >
                <Image source={thumb} style={[styles.tileImg, { backgroundColor: palette.control }]} contentFit="cover" />
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchWrap: { padding: 10 },
  searchInput: { height: 40, borderRadius: 10, paddingHorizontal: 14, fontSize: 15 },
  userRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  userAvatar: { width: 44, height: 44, borderRadius: 22 },
  tile: { flex: 1 / 3, aspectRatio: 1, padding: 1 },
  tileImg: { width: "100%", height: "100%" },
});
