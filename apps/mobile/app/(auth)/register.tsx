import { Link } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSessionStore } from "@/entities/session/model/useSessionStore";
import { mobileApi } from "@/shared/api/mobileApi";
import { usePalette } from "@/shared/config/theme";

export default function RegisterScreen() {
  const palette = usePalette();
  const applyAuth = useSessionStore((s) => s.applyAuth);

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim() || !username.trim() || password.length < 8) {
      setError("Заполните email, username и пароль (минимум 8 символов)");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await mobileApi.register({
        email: email.trim(),
        fullName: fullName.trim() || username.trim(),
        username: username.trim().toLowerCase(),
        password,
      });
      await applyAuth(res);
    } catch {
      setError("Не удалось создать аккаунт");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={[styles.container, { backgroundColor: palette.background }]}
    >
      <View style={styles.inner}>
        <Text style={[styles.logo, { color: palette.foreground }]}>Instagram</Text>

        <TextInput
          placeholder="Email"
          placeholderTextColor={palette.muted}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          style={[
            styles.input,
            { backgroundColor: palette.surface, borderColor: palette.separator, color: palette.foreground },
          ]}
        />
        <TextInput
          placeholder="Имя и фамилия"
          placeholderTextColor={palette.muted}
          value={fullName}
          onChangeText={setFullName}
          style={[
            styles.input,
            { backgroundColor: palette.surface, borderColor: palette.separator, color: palette.foreground },
          ]}
        />
        <TextInput
          placeholder="Имя пользователя"
          placeholderTextColor={palette.muted}
          autoCapitalize="none"
          value={username}
          onChangeText={setUsername}
          style={[
            styles.input,
            { backgroundColor: palette.surface, borderColor: palette.separator, color: palette.foreground },
          ]}
        />
        <TextInput
          placeholder="Пароль"
          placeholderTextColor={palette.muted}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          style={[
            styles.input,
            { backgroundColor: palette.surface, borderColor: palette.separator, color: palette.foreground },
          ]}
        />

        {error && <Text style={[styles.error, { color: palette.danger }]}>{error}</Text>}

        <Pressable
          onPress={() => void handleSubmit()}
          disabled={loading}
          style={[styles.btn, { backgroundColor: palette.primary, opacity: loading ? 0.6 : 1 }]}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.btnText}>Создать аккаунт</Text>
          )}
        </Pressable>

        <View style={styles.footer}>
          <Text style={{ color: palette.muted }}>Уже есть аккаунт? </Text>
          <Link href="/(auth)/login" asChild>
            <Pressable>
              <Text style={{ color: palette.primary, fontWeight: "600" }}>Войти</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center" },
  inner: { paddingHorizontal: 24, gap: 12 },
  logo: { fontSize: 36, fontWeight: "700", textAlign: "center", marginBottom: 24 },
  input: { height: 48, borderWidth: 1, borderRadius: 8, paddingHorizontal: 14, fontSize: 15 },
  error: { fontSize: 13, textAlign: "center" },
  btn: { height: 48, borderRadius: 8, alignItems: "center", justifyContent: "center", marginTop: 4 },
  btnText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  footer: { flexDirection: "row", justifyContent: "center", marginTop: 20 },
});
