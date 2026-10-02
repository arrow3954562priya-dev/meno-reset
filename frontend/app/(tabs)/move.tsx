import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Barbell, Check } from "phosphor-react-native";
import { colors, spacing, radius } from "@/src/theme";
import { WORKOUTS } from "@/src/content";
import { Disclaimer } from "@/src/components/Disclaimer";

export default function Move() {
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState(0);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const w = WORKOUTS[selected];
  const key = (i: number) => `${selected}:${i}`;
  const completed = w.steps.filter((_, i) => done[key(i)]).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID="move-screen">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.md,
          paddingBottom: spacing.xxxl,
          paddingHorizontal: spacing.lg,
        }}
      >
        <Text style={styles.h1}>Strength for life</Text>
        <Text style={styles.sub}>3 sessions a week. Progressive overload. Bone-tapping drills.</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.md }}
        >
          {WORKOUTS.map((item, i) => (
            <TouchableOpacity
              key={item.name}
              onPress={() => setSelected(i)}
              style={[styles.workoutChip, i === selected && styles.workoutChipOn]}
              testID={`workout-chip-${i}`}
            >
              <Barbell size={16} color={i === selected ? colors.onBrandPrimary : colors.brandPrimary} weight="duotone" />
              <Text style={[styles.chipText, i === selected && styles.chipTextOn]}>{item.name.split("·")[0].trim()}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.card}>
          <Text style={styles.workoutTitle}>{w.name}</Text>
          <Text style={styles.workoutMeta}>{w.duration} · {completed}/{w.steps.length} done</Text>

          <View style={styles.divider} />

          {w.steps.map((step, i) => {
            const isDone = !!done[key(i)];
            return (
              <TouchableOpacity
                key={i}
                onPress={() => setDone((p) => ({ ...p, [key(i)]: !isDone }))}
                style={styles.stepRow}
                testID={`workout-step-${i}`}
                activeOpacity={0.7}
              >
                <View style={[styles.stepNum, isDone && styles.stepNumOn]}>
                  {isDone ? (
                    <Check size={14} color={colors.onBrandPrimary} weight="bold" />
                  ) : (
                    <Text style={styles.stepNumText}>{i + 1}</Text>
                  )}
                </View>
                <Text style={[styles.stepText, isDone && styles.stepTextDone]}>{step}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Bone-tapping drill</Text>
        <View style={styles.boneCard}>
          <Text style={styles.boneText}>
            Short impactful loading signals bone to rebuild. Try{" "}
            <Text style={{ color: colors.brandPrimary, fontWeight: "700" }}>
              10 heel drops · 20 stair stomps · 20 small jumps
            </Text>{" "}
            — twice daily. Clear with your clinician if you have osteopenia.
          </Text>
        </View>

        <View style={{ height: spacing.lg }} />
        <Disclaimer />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  h1: { color: colors.onSurface, fontSize: 28, fontWeight: "700", letterSpacing: -0.5 },
  sub: { color: colors.muted, fontSize: 14, marginTop: spacing.xs, marginBottom: spacing.lg },
  workoutChip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: spacing.md, paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1, borderColor: colors.border,
    flexShrink: 0,
  },
  workoutChipOn: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  chipText: { color: colors.onSurface, fontWeight: "600", fontSize: 13 },
  chipTextOn: { color: colors.onBrandPrimary },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  workoutTitle: { color: colors.onSurface, fontSize: 20, fontWeight: "700" },
  workoutMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  stepRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  stepNum: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: colors.surfaceTertiary,
    alignItems: "center", justifyContent: "center",
    marginRight: spacing.md,
  },
  stepNumOn: { backgroundColor: colors.brandPrimary },
  stepNumText: { color: colors.onSurface, fontWeight: "700", fontSize: 12 },
  stepText: { color: colors.onSurface, fontSize: 15, flex: 1 },
  stepTextDone: { color: colors.muted, textDecorationLine: "line-through" },
  sectionLabel: {
    color: colors.muted, fontSize: 11, letterSpacing: 2, fontWeight: "700",
    marginTop: spacing.xl, marginBottom: spacing.sm,
  },
  boneCard: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  boneText: { color: colors.onSurfaceSecondary, fontSize: 14, lineHeight: 22 },
});
