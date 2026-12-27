import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ScrollView, StyleSheet, Switch, Text, View, Pressable } from "react-native";
import { useSessionStore } from "@/entities/session/model/useSessionStore";
import { mobileApi } from "@/shared/api/mobileApi";
import { usePalette } from "@/shared/config/theme";

export default function SettingsScreen() {
  const palette = usePalette();
  const qc = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const setUser = useSessionStore((s) => s.setUser);
  const signOut = useSessionStore((s) => s.signOut);

  const notifSettingsQuery = useQuery({
    queryKey: ["mobile", "notification-settings"],
    queryFn: () => mobileApi.getNotificationSettings(),
  });

  const topicsQuery = useQuery({
    queryKey: ["mobile", "topics"],
    queryFn: () => mobileApi.getMyTopics(),
  });

  const privacyMutation = useMutation({
    mutationFn: (isPrivate: boolean) => mobileApi.updatePrivacy(isPrivate),
    onSuccess: (updated) => {
      if (user) {
        setUser({ ...user, isPrivate: updated?.isPrivate ?? !user.isPrivate });
      }
      void qc.invalidateQueries({ queryKey: ["mobile", "profile"] });
    },
  });

  const pushMutation = useMutation({
    mutationFn: (pushEnabled: boolean) => mobileApi.updateNotificationSettings({ pushEnabled }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["mobile", "notification-settings"] });
    },
  });

  const pushEnabled = notifSettingsQuery.data?.pushEnabled ?? true;
  const topics = topicsQuery.data ?? [];

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: palette.background }]}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.sectionTitle, { color: palette.muted }]}>ПРИВАТНОСТЬ</Text>
      <View style={[styles.card, { borderColor: palette.separator }]}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: palette.foreground }]}>Закрытый аккаунт</Text>
            <Text style={[styles.rowSub, { color: palette.muted }]}>
              Только одобренные подписчики увидят ваши посты и Stories
            </Text>
          </View>
          <Switch
            value={user?.isPrivate ?? false}
            onValueChange={(val) => privacyMutation.mutate(val)}
          />
        </View>
      </View>

      <Text style={[styles.sectionTitle, { color: palette.muted }]}>УВЕДОМЛЕНИЯ</Text>
      <View style={[styles.card, { borderColor: palette.separator }]}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: palette.foreground }]}>Push-уведомления</Text>
            <Text style={[styles.rowSub, { color: palette.muted }]}>
              Получать уведомления о лайках, комментариях и сообщениях
            </Text>
          </View>
          <Switch
            value={pushEnabled}
            onValueChange={(val) => pushMutation.mutate(val)}
          />
        </View>
      </View>

      <Text style={[styles.sectionTitle, { color: palette.muted }]}>ВАШ АЛГОРИТМ</Text>
      <View style={[styles.card, { borderColor: palette.separator }]}>
        {topics.length === 0 ? (
          <Text style={[styles.rowSub, { color: palette.muted }]}>
            Лайкайте и сохраняйте посты, чтобы настроить интересы ленты
          </Text>
        ) : (
          <View style={styles.topicsWrap}>
            {topics.map((t) => (
              <View key={t.id} style={[styles.topicChip, { backgroundColor: palette.control }]}>
                <Text style={{ color: palette.foreground, fontSize: 13 }}>#{t.name}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <Pressable
        onPress={() => void signOut()}
        style={[styles.signOutBtn, { backgroundColor: palette.control }]}
      >
        <Text style={[styles.signOutText, { color: palette.danger }]}>Выйти из аккаунта</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 14 },
  sectionTitle: { fontSize: 12, fontWeight: "700", letterSpacing: 0.6, marginTop: 4 },
  card: { borderWidth: 1, borderRadius: 12, padding: 14 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: "600" },
  rowSub: { fontSize: 12 },
  topicsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  topicChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16 },
  signOutBtn: { marginTop: 12, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  signOutText: { fontSize: 15, fontWeight: "600" },
});
