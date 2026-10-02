import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft, PaperPlaneTilt, Sparkle, Trash } from "phosphor-react-native";
import { colors, spacing, radius } from "@/src/theme";
import { api, getToken } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Disclaimer } from "@/src/components/Disclaimer";

type Msg = { role: "user" | "assistant"; content: string; streaming?: boolean };

const SUGGESTIONS = [
  "Why am I waking at 3am?",
  "How do I stop a hot flash fast?",
  "Is soy safe for me?",
  "What should I eat at breakfast?",
];

export default function Chat() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const listRef = useRef<FlatList>(null);

  const load = useCallback(async () => {
    try {
      const docs = await api<any[]>("/chat/history");
      setMessages(docs.map((d) => ({ role: d.role, content: d.content })));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const send = async (text: string) => {
    const msg = text.trim();
    if (!msg || busy) return;
    setInput("");
    setBusy(true);
    setMessages((prev) => [...prev, { role: "user", content: msg }, { role: "assistant", content: "", streaming: true }]);

    try {
      const token = await getToken();
      const res = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: msg }),
      });

      let full = "";
      if (!res.ok) {
        try {
          const errData = await res.json();
          full = errData.detail || (res.status === 429 ? "Too many messages right now — try again soon." : "Maya is resting right now. Please try again in a moment.");
        } catch {
          full = "Maya is resting right now. Please try again in a moment.";
        }
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: "assistant", content: full };
          return next;
        });
        setBusy(false);
        return;
      }

      const body = await res.text();
      // Parse SSE-style data lines
      const lines = body.split("\n").filter((l) => l.startsWith("data: "));
      for (const line of lines) {
        try {
          const payload = JSON.parse(line.slice(6));
          if (payload.delta) full += payload.delta;
          if (payload.error) full = payload.error;
        } catch {}
      }
      if (!full) full = "I didn't quite catch that. Could you try again?";

      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = { role: "assistant", content: full };
        return next;
      });
    } catch {
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = {
          role: "assistant",
          content: "Maya is resting right now. Please try again in a moment.",
        };
        return next;
      });
    } finally {
      setBusy(false);
    }
  };

  const clearAll = async () => {
    try {
      await api("/chat/history", { method: "DELETE" });
      setMessages([]);
    } catch {}
  };

  const name = user?.name?.split(" ")[0] || "there";

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]} testID="chat-screen">
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn} testID="chat-back">
          <ArrowLeft size={20} color={colors.onSurface} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: spacing.sm }}>
          <Text style={styles.headerTitle}>Ask Maya</Text>
          <Text style={styles.headerSub}>Your menopause guide · grounded in your 6-week program</Text>
        </View>
        <TouchableOpacity onPress={clearAll} style={styles.headerBtn} testID="chat-clear">
          <Trash size={18} color={colors.muted} />
        </TouchableOpacity>
      </View>

      {/* Messages */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brandPrimary} />
        </View>
      ) : messages.length === 0 ? (
        <View style={styles.empty}>
          <Sparkle size={40} color={colors.brandPrimary} weight="duotone" />
          <Text style={styles.emptyTitle}>{"Hi " + name + ", I'm Maya"}</Text>
          <Text style={styles.emptyText}>
            {"Ask me anything about your symptoms, sleep, nutrition, or the 6-week program. I answer from the app's content, so it's always grounded."}
          </Text>
          <View style={styles.suggestWrap}>
            {SUGGESTIONS.map((s) => (
              <TouchableOpacity
                key={s}
                style={styles.suggestChip}
                onPress={() => send(s)}
                testID={`suggest-${s.slice(0, 12).replace(/\s/g, "-")}`}
              >
                <Text style={styles.suggestText}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => (
            <View
              style={[
                styles.bubble,
                item.role === "user" ? styles.bubbleUser : styles.bubbleAssistant,
              ]}
            >
              {item.streaming && !item.content ? (
                <Text style={styles.bubbleText}>…</Text>
              ) : (
                <MarkdownLite text={item.content} isUser={item.role === "user"} />
              )}
            </View>
          )}
        />
      )}

      {/* Input */}
      <KeyboardAwareScrollView
        enabled={false}
        style={{ display: "none" }}
      />
      <View style={[styles.inputBar, { paddingBottom: insets.bottom + spacing.sm }]}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Ask about symptoms, sleep, food…"
          placeholderTextColor={colors.muted}
          multiline
          maxLength={1000}
          editable={!busy}
          testID="chat-input"
          onSubmitEditing={() => send(input)}
          blurOnSubmit
        />
        <TouchableOpacity
          onPress={() => send(input)}
          disabled={busy || !input.trim()}
          style={[styles.sendBtn, (busy || !input.trim()) && { opacity: 0.5 }]}
          testID="chat-send"
        >
          {busy ? (
            <ActivityIndicator color={colors.onBrandPrimary} size="small" />
          ) : (
            <PaperPlaneTilt size={20} color={colors.onBrandPrimary} weight="fill" />
          )}
        </TouchableOpacity>
      </View>
      <View style={{ paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + 4 }}>
        <Disclaimer compact />
      </View>
    </View>
  );
}

function MarkdownLite({ text, isUser }: { text: string; isUser: boolean }) {
  // Renders **bold** segments; everything else plain. Keeps it simple & fast.
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <Text style={[styles.bubbleText, isUser && { color: colors.onBrandPrimary }]}>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") ? (
          <Text key={i} style={{ fontWeight: "700", color: isUser ? colors.onBrandPrimary : colors.brandPrimary }}>
            {p.slice(2, -2)}
          </Text>
        ) : (
          <Text key={i}>{p}</Text>
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerBtn: {
    width: 40, height: 40, borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: colors.border,
  },
  headerTitle: { color: colors.onSurface, fontSize: 18, fontWeight: "700" },
  headerSub: { color: colors.muted, fontSize: 11, marginTop: 2 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  emptyTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "700", marginTop: spacing.md },
  emptyText: {
    color: colors.muted, fontSize: 14, textAlign: "center",
    marginTop: spacing.sm, lineHeight: 20,
  },
  suggestWrap: {
    flexDirection: "row", flexWrap: "wrap",
    justifyContent: "center", gap: spacing.sm,
    marginTop: spacing.xl,
  },
  suggestChip: {
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: spacing.md, paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border,
  },
  suggestText: { color: colors.onSurface, fontSize: 13 },
  bubble: {
    maxWidth: "85%",
    paddingHorizontal: spacing.md, paddingVertical: 10,
    borderRadius: radius.lg,
  },
  bubbleUser: {
    alignSelf: "flex-end",
    backgroundColor: colors.brandPrimary,
    borderBottomRightRadius: 4,
  },
  bubbleAssistant: {
    alignSelf: "flex-start",
    backgroundColor: colors.surfaceSecondary,
    borderBottomLeftRadius: 4,
    borderWidth: 1, borderColor: colors.border,
  },
  bubbleText: { color: colors.onSurface, fontSize: 15, lineHeight: 22 },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    color: colors.onSurface,
    fontSize: 15,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sendBtn: {
    width: 44, height: 44, borderRadius: radius.pill,
    backgroundColor: colors.brandPrimary,
    alignItems: "center", justifyContent: "center",
  },
});
