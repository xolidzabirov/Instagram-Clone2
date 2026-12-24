import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { mobileApi } from "@/shared/api/mobileApi";
import { usePalette } from "@/shared/config/theme";

export default function UserProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const palette = usePalette();
  const router = useRouter();
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ["mobile", "profile", username],
    queryFn: () => mobileApi.getProfile(username),
    enabled: Boolean(username),
  });

  const postsQuery = useInfiniteQuery({
    queryKey: ["mobile", "profile-posts", username],
    queryFn: ({ pageParam }) => mobileApi.getProfilePosts(username, "posts", pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    enabled: Boolean(username) && Boolean(profileQuery.data?.canViewContent),
  });

  const followMutation = useMutation({
    mutationFn: ({ id, follow }: { id: string; follow: boolean }) => mobileApi.followUser(id, follow),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["mobile", "profile", username] }),
  });

  const profile = profileQuery.data;
  const posts = postsQuery.data?.pages.flatMap((p) => p.items) ?? [];

  if (!profile) return null;

  const isFollowing = Boolean(profile.relationship?.following);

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
                source={profile.avatar ?? undefined}
                style={[styles.avatar, { backgroundColor: palette.control }]}
                contentFit="cover"
              />
              <View style={styles.stats}>
                <View style={styles.statItem}>
                  <Text style={[styles.statVal, { color: palette.foreground }]}>{profile.postsCount}</Text>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>Публикации</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statVal, { color: palette.foreground }]}>{profile.followersCount}</Text>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>Подписчики</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statVal, { color: palette.foreground }]}>{profile.followingCount}</Text>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>Подписки</Text>
                </View>
              </View>
            </View>
            <Text style={{ fontWeight: "700", color: palette.foreground }}>{profile.fullName || profile.username}</Text>
            {profile.bio ? <Text style={{ color: palette.foreground }}>{profile.bio}</Text> : null}

            {!profile.isMe && (
              <Pressable
                onPress={() => followMutation.mutate({ id: profile.id, follow: !isFollowing })}
                style={[
                  styles.followBtn,
                  { backgroundColor: isFollowing ? palette.control : palette.primary },
                ]}
              >
                <Text style={{ color: isFollowing ? palette.foreground : "#fff", fontWeight: "600" }}>
                  {isFollowing ? "Подписки" : "Подписаться"}
                </Text>
              </Pressable>
            )}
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
  followBtn: { height: 36, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  tile: { flex: 1 / 3, aspectRatio: 3 / 4, padding: 1 },
  tileImg: { width: "100%", height: "100%" },
});
