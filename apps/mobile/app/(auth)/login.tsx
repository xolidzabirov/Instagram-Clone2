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

export default function LoginScreen() {
  const palette = usePalette();
  const applyAuth = useSessionStore((s) => s.applyAuth);

  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!login.trim() || !password) return;
    setError(null);
    setLoading(true);
    try {
      const res = await mobileApi.login({ login: login.trim(), password });
      await applyAuth(res);
    } catch {
      setError("Неверный логин или пароль");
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
          placeholder="Имя пользователя или email"
          placeholderTextColor={palette.muted}
          autoCapitalize="none"
          value={login}
          onChangeText={setLogin}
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
            <Text style={styles.btnText}>Войти</Text>
          )}
        </Pressable>

        <View style={styles.footer}>
          <Text style={{ color: palette.muted }}>Нет аккаунта? </Text>
          <Link href="/(auth)/register" asChild>
            <Pressable>
              <Text style={{ color: palette.primary, fontWeight: "600" }}>Зарегистрироваться</Text>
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
