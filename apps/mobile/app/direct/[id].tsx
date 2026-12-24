import type { MessageItem } from "@ig/shared";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSessionStore } from "@/entities/session/model/useSessionStore";
import { mobileApi } from "@/shared/api/mobileApi";
import { getSocket } from "@/shared/api/socket";
import { usePalette } from "@/shared/config/theme";

export default function DirectThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const palette = usePalette();
  const queryClient = useQueryClient();
  const currentUserId = useSessionStore((s) => s.user?.id);
  const [text, setText] = useState("");

  const messagesQuery = useInfiniteQuery({
    queryKey: ["mobile", "messages", id],
    queryFn: ({ pageParam }) => mobileApi.getMessages(id, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    enabled: Boolean(id),
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !id) return;
    socket.emit("conversation:join", { conversationId: id });
    const onNew = (msg: MessageItem) => {
      if (msg.conversationId === id) {
        void queryClient.invalidateQueries({ queryKey: ["mobile", "messages", id] });
      }
    };
    socket.on("message:new", onNew);
    return () => {
      socket.emit("conversation:leave", { conversationId: id });
      socket.off("message:new", onNew);
    };
  }, [id, queryClient]);

  const sendMutation = useMutation({
    mutationFn: (value: string) =>
      mobileApi.sendMessage(id, value, `${Date.now()}-${Math.random().toString(36).slice(2)}`),
    onSuccess: () => {
      setText("");
      void queryClient.invalidateQueries({ queryKey: ["mobile", "messages", id] });
    },
  });

  const messages = messagesQuery.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[styles.root, { backgroundColor: palette.background }]}
    >
      <FlatList
        data={messages}
        inverted
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 12, gap: 8 }}
        renderItem={({ item }) => {
          const isMe = item.senderId === currentUserId;
          return (
            <View
              style={[
                styles.bubble,
                {
                  alignSelf: isMe ? "flex-end" : "flex-start",
                  backgroundColor: isMe ? palette.primary : palette.control,
                },
              ]}
            >
              <Text style={{ color: isMe ? "#fff" : palette.foreground, fontSize: 15 }}>
                {item.text ?? "Медиа"}
              </Text>
            </View>
          );
        }}
      />

      <View style={[styles.composer, { borderTopColor: palette.separator }]}>
        <TextInput
          placeholder="Сообщение..."
          placeholderTextColor={palette.muted}
          value={text}
          onChangeText={setText}
          style={[styles.input, { backgroundColor: palette.control, color: palette.foreground }]}
        />
        <Pressable
          onPress={() => text.trim() && sendMutation.mutate(text.trim())}
          style={styles.sendBtn}
        >
          <Text style={{ color: palette.primary, fontWeight: "700" }}>Отправить</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bubble: { maxWidth: "75%", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18 },
  composer: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, height: 40, borderRadius: 20, paddingHorizontal: 14, fontSize: 15 },
  sendBtn: { paddingHorizontal: 8 },
});
