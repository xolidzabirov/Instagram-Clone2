import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { mobileApi } from "@/shared/api/mobileApi";
import { usePalette } from "@/shared/config/theme";

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const palette = usePalette();
  const queryClient = useQueryClient();
  const [commentText, setCommentText] = useState("");

  const postQuery = useQuery({
    queryKey: ["mobile", "post", id],
    queryFn: () => mobileApi.getPost(id),
    enabled: Boolean(id),
  });

  const commentsQuery = useInfiniteQuery({
    queryKey: ["mobile", "comments", id],
    queryFn: ({ pageParam }) => mobileApi.getComments(id, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    enabled: Boolean(id),
  });

  const addComment = useMutation({
    mutationFn: (text: string) => mobileApi.addComment(id, text),
    onSuccess: () => {
      setCommentText("");
      void queryClient.invalidateQueries({ queryKey: ["mobile", "comments", id] });
    },
  });

  const post = postQuery.data;
  const comments = commentsQuery.data?.pages.flatMap((p) => p.items) ?? [];
  const firstMedia = post?.media[0];
  const img = firstMedia?.urls["1080"] ?? firstMedia?.urls["poster"] ?? firstMedia?.urls["640"];

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <FlatList
        data={comments}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={
          post ? (
            <View style={{ paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.separator }}>
              {img && <Image source={img} style={[styles.img, { backgroundColor: palette.control }]} contentFit="cover" />}
              <View style={{ padding: 12, gap: 4 }}>
                <Text style={{ fontWeight: "700", color: palette.foreground }}>{post.author.username}</Text>
                {post.caption ? <Text style={{ color: palette.foreground }}>{post.caption}</Text> : null}
              </View>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <View style={styles.commentRow}>
            <Text style={{ color: palette.foreground }}>
              <Text style={{ fontWeight: "700" }}>{item.author.username} </Text>
              {item.text}
            </Text>
          </View>
        )}
      />

      <View style={[styles.composer, { borderTopColor: palette.separator }]}>
        <TextInput
          placeholder="Добавьте комментарий..."
          placeholderTextColor={palette.muted}
          value={commentText}
          onChangeText={setCommentText}
          style={[styles.input, { backgroundColor: palette.control, color: palette.foreground }]}
        />
        <Pressable onPress={() => commentText.trim() && addComment.mutate(commentText.trim())}>
          <Text style={{ color: palette.primary, fontWeight: "700", paddingHorizontal: 8 }}>Опубликовать</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  img: { width: "100%", aspectRatio: 4 / 5 },
  commentRow: { paddingHorizontal: 14, paddingVertical: 8 },
  composer: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, height: 40, borderRadius: 20, paddingHorizontal: 14 },
});
