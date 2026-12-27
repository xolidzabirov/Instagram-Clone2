import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { mobileApi } from "@/shared/api/mobileApi";
import { usePalette } from "@/shared/config/theme";
import { uploadMobileMedia, type LocalMediaAsset } from "@/shared/lib/uploadMedia";

export default function CreateScreen() {
  const palette = usePalette();
  const router = useRouter();

  const [asset, setAsset] = useState<LocalMediaAsset | null>(null);
  const [caption, setCaption] = useState("");
  const [mode, setMode] = useState<"POST" | "STORY">("POST");
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      quality: 0.9,
    });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      setAsset({
        uri: a.uri,
        mimeType: a.mimeType ?? undefined,
        fileSize: a.fileSize ?? undefined,
        type: a.type === "video" ? "video" : "image",
      });
    }
  };

  const openCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images", "videos"],
      quality: 0.9,
    });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      setAsset({
        uri: a.uri,
        mimeType: a.mimeType ?? undefined,
        fileSize: a.fileSize ?? undefined,
        type: a.type === "video" ? "video" : "image",
      });
    }
  };

  const handlePublish = async () => {
    if (!asset) return;
    setError(null);
    setPublishing(true);
    try {
      const mediaId = await uploadMobileMedia(asset, mode);
      if (mode === "STORY") {
        await mobileApi.createStory({ mediaId, audience: "ALL", stickers: [] });
      } else {
        await mobileApi.createPost({
          type: asset.type === "video" ? "REEL" : "POST",
          mediaIds: [mediaId],
          aspectRatio: asset.type === "video" ? "VERTICAL_9_16" : "PORTRAIT_4_5",
          caption: caption.trim(),
          locationId: null,
          tags: [],
          altTexts: {},
          slideCaptions: {},
          hideLikes: false,
          commentsDisabled: false,
          isDraft: false,
        });
      }
      router.back();
    } catch {
      setError("Не удалось опубликовать");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: palette.background }]}
      contentContainerStyle={styles.content}
    >
      <View style={styles.modeRow}>
        {(["POST", "STORY"] as const).map((item) => (
          <Pressable
            key={item}
            onPress={() => setMode(item)}
            style={[
              styles.modeBtn,
              { backgroundColor: mode === item ? palette.primary : palette.control },
            ]}
          >
            <Text style={{ color: mode === item ? "#fff" : palette.foreground, fontWeight: "600" }}>
              {item === "POST" ? "Публикация" : "История"}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.pickerRow}>
        <Pressable onPress={() => void pickFromGallery()} style={[styles.pickBtn, { backgroundColor: palette.control }]}>
          <Text style={{ color: palette.foreground, fontWeight: "600" }}>Галерея</Text>
        </Pressable>
        <Pressable onPress={() => void openCamera()} style={[styles.pickBtn, { backgroundColor: palette.control }]}>
          <Text style={{ color: palette.foreground, fontWeight: "600" }}>Камера</Text>
        </Pressable>
      </View>

      {asset && (
        <Image
          source={asset.uri}
          style={[styles.preview, { backgroundColor: palette.control }]}
          contentFit="cover"
        />
      )}

      {mode === "POST" && (
        <TextInput
          placeholder="Добавьте подпись..."
          placeholderTextColor={palette.muted}
          multiline
          value={caption}
          onChangeText={setCaption}
          style={[
            styles.captionInput,
            { backgroundColor: palette.surface, borderColor: palette.separator, color: palette.foreground },
          ]}
        />
      )}

      {error && <Text style={{ color: palette.danger, textAlign: "center" }}>{error}</Text>}

      <Pressable
        onPress={() => void handlePublish()}
        disabled={!asset || publishing}
        style={[
          styles.publishBtn,
          { backgroundColor: palette.primary, opacity: !asset || publishing ? 0.5 : 1 },
        ]}
      >
        {publishing ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={{ color: "#fff", fontWeight: "600", fontSize: 15 }}>Поделиться</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 14 },
  modeRow: { flexDirection: "row", gap: 10 },
  modeBtn: { flex: 1, height: 40, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  pickerRow: { flexDirection: "row", gap: 10 },
  pickBtn: { flex: 1, height: 44, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  preview: { width: "100%", aspectRatio: 4 / 5, borderRadius: 12 },
  captionInput: { minHeight: 96, borderWidth: 1, borderRadius: 10, padding: 12, textAlignVertical: "top", fontSize: 15 },
  publishBtn: { height: 48, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
