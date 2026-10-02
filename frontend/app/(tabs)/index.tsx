import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, CheckCircle, Fire, Moon, Smiley, SignOut, Sparkle } from "phosphor-react-native";
import { colors, spacing, radius } from "@/src/theme";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { MODULES } from "@/src/content";
import { ProgressRing } from "@/src/components/ProgressRing";
import { Disclaimer } from "@/src/components/Disclaimer";

const HERO = "https://images.unsplash.com/photo-1658998765621-2cf0f12e059f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2OTV8MHwxfHNlYXJjaHwzfHxhYnN0cmFjdCUyMHdhcm0lMjBwZWFjaCUyMGNhbG0lMjBncmFkaWVudHxlbnwwfHx8fDE3OTA5Nzg3ODR8MA&ixlib=rb-4.1.0&q=85";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [progress, setProgress] = useState<{ streak: number; day_number: number; modules: any[] } | null>(null);
  const [rituals, setRituals] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const currentModule = useMemo(() => {
    const dayNum = progress?.day_number || 1;
    const idx = Math.min(5, Math.max(0, Math.floor((dayNum - 1) / 7)));
    return MODULES[idx];
  }, [progress]);

  const load = useCallback(async () => {
    try {
      const [p, r] = await Promise.all([
        api<any>("/progress"),
        api<any>(`/rituals?d=${todayStr()}`),
      ]);
      setProgress(p);
      const map: Record<string, boolean> = {};
      (r.entries || []).forEach((e: any) => { map[`${e.module_id}:${e.ritual_id}`] = !!e.checked; });
      setRituals(map);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const toggleRitual = async (moduleId: number, ritualId: string) => {
    const key = `${moduleId}:${ritualId}`;
    const newVal = !rituals[key];
    setRituals((prev) => ({ ...prev, [key]: newVal }));
    try {
      await api("/rituals/toggle", {
        method: "POST",
        body: { module_id: moduleId, ritual_id: ritualId, date: todayStr(), checked: newVal },
      });
      // refresh streak
      const p = await api<any>("/progress");
      setProgress(p);
    } catch {
      setRituals((prev) => ({ ...prev, [key]: !newVal }));
    }
  };

  const ritualsForToday = currentModule.rituals;
  const ritualsDone = ritualsForToday.filter((r) => rituals[`${currentModule.id}:${r.id}`]).length;
  const ritualProgress = ritualsDone / ritualsForToday.length;

  const name = user?.name?.split(" ")[0] || "there";

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.brandPrimary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID="home-screen">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.md,
          paddingBottom: spacing.xxxl,
          paddingHorizontal: spacing.lg,
        }}
        refreshControl={<RefreshControl tintColor={colors.brandPrimary} refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hello}>{greeting()},</Text>
            <Text style={styles.name} testID="home-greeting">{name}</Text>
          </View>
          <TouchableOpacity onPress={logout} style={styles.logoutBtn} testID="logout-button">
            <SignOut size={18} color={colors.onSurfaceSecondary} />
          </TouchableOpacity>
        </View>

        {/* Streak + day */}
        <View style={styles.statsRow}>
          <View style={styles.statPill}>
            <Fire size={16} color={colors.brandPrimary} weight="fill" />
            <Text style={styles.statText} testID="home-streak">{progress?.streak || 0} day streak</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statText} testID="home-day">Day {progress?.day_number || 1} of 42</Text>
          </View>
        </View>

        {/* Hero progress card */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.push(`/modules/${currentModule.id}`)}
          style={styles.heroCard}
          testID="current-module-card"
        >
          <Image source={{ uri: HERO }} style={StyleSheet.absoluteFillObject} contentFit="cover" />
          <LinearGradient
            colors={["rgba(26,26,46,0.3)", "rgba(26,26,46,0.85)"]}
            style={StyleSheet.absoluteFillObject}
          />
          <View style={styles.heroContent}>
            <ProgressRing size={160} stroke={12} progress={ritualProgress}>
              <Text style={styles.ringPct}>{Math.round(ritualProgress * 100)}%</Text>
              <Text style={styles.ringLabel}>today</Text>
            </ProgressRing>
            <View style={{ flex: 1, marginLeft: spacing.lg }}>
              <Text style={styles.heroTag}>WEEK {currentModule.week} · MODULE {currentModule.id}</Text>
              <Text style={styles.heroTitle}>{currentModule.title}</Text>
              <Text style={styles.heroSub} numberOfLines={2}>{currentModule.subtitle}</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Feel-good encouragement */}
        <View style={styles.encourageCard}>
          <Image
            source={require("../../assets/images/calm-woman.png")}
            style={StyleSheet.absoluteFillObject}
            contentFit="cover"
          />
          <LinearGradient
            colors={["rgba(26,26,46,0.05)", "rgba(26,26,46,0.5)", "rgba(26,26,46,0.85)"]}
            style={StyleSheet.absoluteFillObject}
          />
          <View style={styles.encourageBody}>
            <Text style={styles.encourageQuote}>
              "Small rituals, gently done, change everything."
            </Text>
            <Text style={styles.encourageMeta}>You're doing beautifully, {name}.</Text>
          </View>
        </View>

        {/* Today's rituals */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Today's rituals</Text>
            <Text style={styles.cardCount}>{ritualsDone}/{ritualsForToday.length}</Text>
          </View>
          {ritualsForToday.map((r) => {
            const key = `${currentModule.id}:${r.id}`;
            const done = !!rituals[key];
            return (
              <TouchableOpacity
                key={r.id}
                style={styles.ritualRow}
                onPress={() => toggleRitual(currentModule.id, r.id)}
                testID={`ritual-${r.id}`}
                activeOpacity={0.7}
              >
                <View style={[styles.checkbox, done && styles.checkboxOn]}>
                  {done && <Check size={14} color={colors.onBrandPrimary} weight="bold" />}
                </View>
                <Text style={[styles.ritualText, done && styles.ritualTextDone]}>{r.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Quick log */}
        <Text style={styles.sectionLabel}>Quick log</Text>
        <View style={styles.quickRow}>
          <QuickTile icon={<Fire size={22} color={colors.brandPrimary} weight="duotone" />} label="Hot flash" onPress={() => router.push("/(tabs)/track")} testID="quick-log-hot-flash" />
          <QuickTile icon={<Moon size={22} color={colors.brandPrimary} weight="duotone" />} label="Sleep" onPress={() => router.push("/(tabs)/track")} testID="quick-log-sleep" />
          <QuickTile icon={<Smiley size={22} color={colors.brandPrimary} weight="duotone" />} label="Mood" onPress={() => router.push("/(tabs)/track")} testID="quick-log-mood" />
        </View>

        {/* Modules list */}
        <Text style={styles.sectionLabel}>Your 6-week plan</Text>
        <View style={{ gap: spacing.sm }}>
          {MODULES.map((m) => {
            const isCurrent = m.id === currentModule.id;
            const isPast = m.id < currentModule.id;
            return (
              <TouchableOpacity
                key={m.id}
                style={[styles.moduleRow, isCurrent && styles.moduleRowActive]}
                onPress={() => router.push(`/modules/${m.id}`)}
                testID={`module-row-${m.id}`}
              >
                <View style={styles.moduleNum}>
                  {isPast ? (
                    <CheckCircle size={22} color={colors.brandPrimary} weight="fill" />
                  ) : (
                    <Text style={styles.moduleNumText}>{m.id}</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.moduleTitle}>{m.title}</Text>
                  <Text style={styles.moduleSub} numberOfLines={1}>Week {m.week}</Text>
                </View>
                {isCurrent && <Text style={styles.nowPill}>NOW</Text>}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ height: spacing.lg }} />
        <Disclaimer />
      </ScrollView>

      {/* Ask Maya FAB */}
      <TouchableOpacity
        onPress={() => router.push("/chat")}
        style={styles.mayaFab}
        testID="ask-maya-fab"
        activeOpacity={0.9}
      >
        <Sparkle size={20} color={colors.onBrandPrimary} weight="fill" />
        <Text style={styles.mayaFabText}>Ask Maya</Text>
      </TouchableOpacity>
    </View>
  );
}

function QuickTile({ icon, label, onPress, testID }: any) {
  return (
    <TouchableOpacity style={styles.quickTile} onPress={onPress} testID={testID}>
      {icon}
      <Text style={styles.quickLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: "row", alignItems: "flex-end", marginBottom: spacing.lg },
  hello: { color: colors.muted, fontSize: 14 },
  name: { color: colors.onSurface, fontSize: 32, fontWeight: "700", letterSpacing: -0.5 },
  logoutBtn: {
    width: 40, height: 40, borderRadius: radius.pill,
    alignItems: "center", justifyContent: "center",
    backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border,
  },
  statsRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.lg },
  statPill: {
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statText: { color: colors.onSurface, fontSize: 13, fontWeight: "600" },
  heroCard: {
    height: 200,
    borderRadius: radius.xl,
    overflow: "hidden",
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  encourageCard: {
    height: 180,
    borderRadius: radius.xl,
    overflow: "hidden",
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "flex-end",
  },
  encourageBody: { padding: spacing.lg },
  encourageQuote: {
    color: colors.onSurface,
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 24,
    letterSpacing: -0.2,
  },
  encourageMeta: {
    color: colors.brandPrimary,
    fontSize: 12,
    letterSpacing: 0.5,
    fontWeight: "600",
    marginTop: 4,
  },
  heroContent: { flex: 1, flexDirection: "row", alignItems: "center", padding: spacing.lg },
  ringPct: { color: colors.onSurface, fontSize: 32, fontWeight: "700" },
  ringLabel: { color: colors.muted, fontSize: 11, letterSpacing: 2 },
  heroTag: { color: colors.brandPrimary, fontSize: 10, letterSpacing: 2, fontWeight: "700", marginBottom: 6 },
  heroTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "700", letterSpacing: -0.3 },
  heroSub: { color: colors.onSurfaceSecondary, fontSize: 13, marginTop: 4, lineHeight: 18 },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.md },
  cardTitle: { color: colors.onSurface, fontSize: 17, fontWeight: "700" },
  cardCount: { color: colors.brandPrimary, fontSize: 14, fontWeight: "700" },
  ritualRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  checkbox: {
    width: 22, height: 22, borderRadius: 6,
    borderWidth: 1.5, borderColor: colors.borderStrong,
    marginRight: spacing.md, alignItems: "center", justifyContent: "center",
  },
  checkboxOn: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  ritualText: { color: colors.onSurface, fontSize: 15, flex: 1 },
  ritualTextDone: { color: colors.muted, textDecorationLine: "line-through" },
  sectionLabel: {
    color: colors.muted,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  quickRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.xl },
  quickTile: {
    flex: 1, backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg, padding: spacing.md,
    alignItems: "center",
    borderWidth: 1, borderColor: colors.border,
    gap: 6,
  },
  quickLabel: { color: colors.onSurface, fontSize: 12, fontWeight: "600" },
  moduleRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  moduleRowActive: { borderColor: colors.brandPrimary },
  moduleNum: {
    width: 36, height: 36, borderRadius: radius.pill,
    backgroundColor: colors.surfaceTertiary,
    alignItems: "center", justifyContent: "center",
  },
  moduleNumText: { color: colors.onSurface, fontWeight: "700" },
  moduleTitle: { color: colors.onSurface, fontSize: 15, fontWeight: "600" },
  moduleSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  nowPill: {
    color: colors.onBrandPrimary,
    backgroundColor: colors.brandPrimary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  mayaFab: {
    position: "absolute",
    right: spacing.lg,
    bottom: spacing.xl,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.brandPrimary,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderRadius: radius.pill,
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  mayaFabText: { color: colors.onBrandPrimary, fontWeight: "700", fontSize: 14 },
});
