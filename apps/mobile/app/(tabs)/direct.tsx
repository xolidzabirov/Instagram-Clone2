import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { mobileApi } from "@/shared/api/mobileApi";
import { usePalette } from "@/shared/config/theme";

export default function DirectTabScreen() {
  const palette = usePalette();
  const router = useRouter();

  const notesQuery = useQuery({
    queryKey: ["mobile", "notes"],
    queryFn: () => mobileApi.getNotes(),
  });

  const convsQuery = useInfiniteQuery({
    queryKey: ["mobile", "conversations"],
    queryFn: ({ pageParam }) => mobileApi.getConversations("primary", pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
  });

  const conversations = convsQuery.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          (notesQuery.data ?? []).length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.notesRow}
            >
              {(notesQuery.data ?? []).map((note) => (
                <View key={note.id} style={styles.noteItem}>
                  <View style={[styles.bubble, { backgroundColor: palette.elevated, borderColor: palette.separator }]}>
                    <Text numberOfLines={2} style={{ color: palette.foreground, fontSize: 11 }}>
                      {note.text}
                    </Text>
                  </View>
                  <Image
                    source={note.author.avatar ?? undefined}
                    style={[styles.noteAvatar, { backgroundColor: palette.control }]}
                    contentFit="cover"
                  />
                  <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11, marginTop: 4 }}>
                    {note.author.username}
                  </Text>
                </View>
              ))}
            </ScrollView>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: "/direct/[id]", params: { id: item.id } })}
            style={styles.convRow}
          >
            <Image
              source={item.avatarUrl ?? undefined}
              style={[styles.convAvatar, { backgroundColor: palette.control }]}
              contentFit="cover"
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.convTitle, { color: palette.foreground }]}>{item.title}</Text>
              <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 13 }}>
                {item.lastMessage?.text ?? "Сообщение"}
              </Text>
            </View>
            {item.unreadCount > 0 && <View style={[styles.unreadDot, { backgroundColor: palette.primary }]} />}
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  notesRow: { padding: 12, gap: 14 },
  noteItem: { alignItems: "center", width: 72 },
  bubble: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 4 },
  noteAvatar: { width: 52, height: 52, borderRadius: 26 },
  convRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  convAvatar: { width: 52, height: 52, borderRadius: 26 },
  convTitle: { fontSize: 14, fontWeight: "600" },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
});
