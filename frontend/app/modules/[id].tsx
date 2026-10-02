import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Check, CheckCircle } from "phosphor-react-native";
import { colors, spacing, radius } from "@/src/theme";
import { api } from "@/src/api";
import { MODULES } from "@/src/content";
import { Disclaimer } from "@/src/components/Disclaimer";

const HERO = "https://images.unsplash.com/photo-1658998765621-2cf0f12e059f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2OTV8MHwxfHNlYXJjaHwzfHxhYnN0cmFjdCUyMHdhcm0lMjBwZWFjaCUyMGNhbG0lMjBncmFkaWVudHxlbnwwfHx8fDE3OTA5Nzg3ODR8MA&ixlib=rb-4.1.0&q=85";

function todayStr() { return new Date().toISOString().slice(0, 10); }

export default function ModuleDetail() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const moduleId = parseInt(id || "1", 10);
  const mod = MODULES.find((m) => m.id === moduleId) || MODULES[0];

  const [rituals, setRituals] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState(false);

  const load = useCallback(async () => {
    try {
      const [r, p] = await Promise.all([
        api<any>(`/rituals?d=${todayStr()}`),
        api<any>("/progress"),
      ]);
      const map: Record<string, boolean> = {};
      (r.entries || []).forEach((e: any) => {
        if (e.module_id === moduleId) map[e.ritual_id] = !!e.checked;
      });
      setRituals(map);
      const mp = (p.modules || []).find((x: any) => x.module_id === moduleId);
      setDone(!!mp?.completed);
    } finally {
      setLoading(false);
    }
  }, [moduleId]);

  useEffect(() => { load(); }, [load]);

  const toggle = async (rid: string) => {
    const next = !rituals[rid];
    setRituals((p) => ({ ...p, [rid]: next }));
    try {
      await api("/rituals/toggle", {
        method: "POST",
        body: { module_id: moduleId, ritual_id: rid, date: todayStr(), checked: next },
      });
    } catch {
      setRituals((p) => ({ ...p, [rid]: !next }));
    }
  };

  const markComplete = async () => {
    setDone(true);
    try {
      await api("/progress/module", {
        method: "POST",
        body: { module_id: moduleId, completed: true },
      });
    } catch {
      setDone(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.brandPrimary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID={`module-${moduleId}-screen`}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={styles.hero}>
          <Image source={{ uri: HERO }} style={StyleSheet.absoluteFillObject} contentFit="cover" />
          <LinearGradient
            colors={["rgba(26,26,46,0.3)", "rgba(26,26,46,0.95)", colors.surface]}
            style={StyleSheet.absoluteFillObject}
          />
          <View style={[styles.heroTop, { paddingTop: insets.top + spacing.sm }]}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} testID="back-button">
              <ArrowLeft size={20} color={colors.onSurface} />
            </TouchableOpacity>
            {done && (
              <View style={styles.doneBadge}>
                <CheckCircle size={14} color={colors.success} weight="fill" />
                <Text style={styles.doneText}>Completed</Text>
              </View>
            )}
          </View>
          <View style={styles.heroBody}>
            <Text style={styles.heroTag}>WEEK {mod.week} · MODULE {mod.id}</Text>
            <Text style={styles.heroTitle}>{mod.title}</Text>
            <Text style={styles.heroSub}>{mod.subtitle}</Text>
          </View>
        </View>

        <View style={{ paddingHorizontal: spacing.lg }}>
          {/* Rituals */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Daily rituals</Text>
            {mod.rituals.map((r) => {
              const on = !!rituals[r.id];
              return (
                <TouchableOpacity
                  key={r.id}
                  onPress={() => toggle(r.id)}
                  style={styles.ritualRow}
                  activeOpacity={0.7}
                  testID={`module-ritual-${r.id}`}
                >
                  <View style={[styles.checkbox, on && styles.checkboxOn]}>
                    {on && <Check size={14} color={colors.onBrandPrimary} weight="bold" />}
                  </View>
                  <Text style={[styles.ritualText, on && styles.ritualTextDone]}>{r.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Sections */}
          {mod.sections.map((s, i) => (
            <View key={i} style={styles.section}>
              <Text style={styles.sectionTitle}>{s.heading}</Text>
              <Text style={styles.sectionBody}>{s.body}</Text>
            </View>
          ))}

          {/* Complete module CTA */}
          <TouchableOpacity
            onPress={markComplete}
            disabled={done}
            style={[styles.completeBtn, done && { backgroundColor: colors.success }]}
            testID="complete-module-button"
          >
            <Text style={styles.completeText}>
              {done ? "Module completed ✓" : "Mark module complete"}
            </Text>
          </TouchableOpacity>

          <View style={{ height: spacing.lg }} />
          <Disclaimer />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: 320, overflow: "hidden" },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center", justifyContent: "center",
  },
  doneBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "rgba(52,199,89,0.15)",
    paddingHorizontal: spacing.md, paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.success,
  },
  doneText: { color: colors.success, fontSize: 11, fontWeight: "700", letterSpacing: 0.5 },
  heroBody: { position: "absolute", bottom: spacing.lg, left: spacing.lg, right: spacing.lg },
  heroTag: { color: colors.brandPrimary, fontSize: 11, letterSpacing: 2, fontWeight: "700" },
  heroTitle: { color: colors.onSurface, fontSize: 30, fontWeight: "700", letterSpacing: -0.5, marginTop: 6 },
  heroSub: { color: colors.onSurfaceSecondary, fontSize: 14, marginTop: 4 },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.lg,
  },
  cardTitle: { color: colors.onSurface, fontSize: 17, fontWeight: "700", marginBottom: spacing.sm },
  ritualRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  checkbox: {
    width: 22, height: 22, borderRadius: 6,
    borderWidth: 1.5, borderColor: colors.borderStrong,
    marginRight: spacing.md, alignItems: "center", justifyContent: "center",
  },
  checkboxOn: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  ritualText: { color: colors.onSurface, fontSize: 15, flex: 1 },
  ritualTextDone: { color: colors.muted, textDecorationLine: "line-through" },
  section: { marginTop: spacing.xl },
  sectionTitle: { color: colors.brandPrimary, fontSize: 18, fontWeight: "700", marginBottom: spacing.sm, letterSpacing: -0.3 },
  sectionBody: { color: colors.onSurfaceSecondary, fontSize: 15, lineHeight: 24 },
  completeBtn: {
    backgroundColor: colors.brandPrimary,
    paddingVertical: 16,
    borderRadius: radius.pill,
    alignItems: "center",
    marginTop: spacing.xxl,
  },
  completeText: { color: colors.onBrandPrimary, fontWeight: "700", fontSize: 16 },
});
