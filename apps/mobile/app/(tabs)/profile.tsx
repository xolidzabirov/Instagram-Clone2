import { useInfiniteQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { Link, useRouter } from "expo-router";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSessionStore } from "@/entities/session/model/useSessionStore";
import { mobileApi } from "@/shared/api/mobileApi";
import { usePalette } from "@/shared/config/theme";

export default function ProfileTabScreen() {
  const palette = usePalette();
  const router = useRouter();
  const user = useSessionStore((s) => s.user);
  const signOut = useSessionStore((s) => s.signOut);

  const postsQuery = useInfiniteQuery({
    queryKey: ["mobile", "profile-posts", user?.username],
    queryFn: ({ pageParam }) => mobileApi.getProfilePosts(user!.username, "posts", pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    enabled: Boolean(user?.username),
  });

  const posts = postsQuery.data?.pages.flatMap((p) => p.items) ?? [];

  if (!user) return null;

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <FlatList
        data={posts}
        numColumns={3}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.topRow}>
              <Image
                source={user.avatar ?? undefined}
                style={[styles.avatar, { backgroundColor: palette.control }]}
                contentFit="cover"
              />
              <View style={styles.stats}>
                <View style={styles.statItem}>
                  <Text style={[styles.statVal, { color: palette.foreground }]}>{user.postsCount}</Text>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>Публикации</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statVal, { color: palette.foreground }]}>{user.followersCount}</Text>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>Подписчики</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statVal, { color: palette.foreground }]}>{user.followingCount}</Text>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>Подписки</Text>
                </View>
              </View>
            </View>

            <Text style={[styles.name, { color: palette.foreground }]}>{user.fullName || user.username}</Text>
            {user.bio ? <Text style={{ color: palette.foreground, fontSize: 13 }}>{user.bio}</Text> : null}

            <View style={styles.btnRow}>
              <Link href="/create" asChild>
                <Pressable style={[styles.btn, { backgroundColor: palette.control }]}>
                  <Text style={[styles.btnText, { color: palette.foreground }]}>Создать пост</Text>
                </Pressable>
              </Link>
              <Link href="/settings" asChild>
                <Pressable style={[styles.btn, { backgroundColor: palette.control }]}>
                  <Text style={[styles.btnText, { color: palette.foreground }]}>Настройки</Text>
                </Pressable>
              </Link>
              <Pressable onPress={() => void signOut()} style={[styles.btn, { backgroundColor: palette.control }]}>
                <Text style={[styles.btnText, { color: palette.danger }]}>Выйти</Text>
              </Pressable>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: "/post/[id]", params: { id: item.id } })}
            style={styles.tile}
          >
            <Image source={item.thumbnail ?? undefined} style={[styles.tileImg, { backgroundColor: palette.control }]} contentFit="cover" />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { padding: 16, gap: 10 },
  topRow: { flexDirection: "row", alignItems: "center", gap: 20 },
  avatar: { width: 80, height: 80, borderRadius: 40 },
  stats: { flex: 1, flexDirection: "row", justifyContent: "space-around" },
  statItem: { alignItems: "center" },
  statVal: { fontSize: 17, fontWeight: "700" },
  name: { fontSize: 14, fontWeight: "600" },
  btnRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  btn: { flex: 1, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  btnText: { fontSize: 13, fontWeight: "600" },
  tile: { flex: 1 / 3, aspectRatio: 3 / 4, padding: 1 },
  tileImg: { width: "100%", height: "100%" },
});
