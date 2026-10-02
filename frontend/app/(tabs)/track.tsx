import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from "react-native";
import Slider from "@react-native-community/slider";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check } from "phosphor-react-native";
import { colors, spacing, radius } from "@/src/theme";
import { api } from "@/src/api";
import { LineChartCard } from "@/src/components/LineChartCard";
import { Disclaimer } from "@/src/components/Disclaimer";

function todayStr() { return new Date().toISOString().slice(0, 10); }

export default function Track() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hot, setHot] = useState(0);
  const [sleep, setSleep] = useState(7);
  const [mood, setMood] = useState(7);
  const [energy, setEnergy] = useState(7);
  const [weight, setWeight] = useState<string>("");
  const [history, setHistory] = useState<any[]>([]);

  const load = useCallback(async () => {
    try {
      const [today, list] = await Promise.all([
        api<any>("/symptoms/today"),
        api<any[]>("/symptoms?days=14"),
      ]);
      if (today && today.hot_flashes !== undefined) setHot(today.hot_flashes ?? 0);
      if (today && today.sleep_score !== undefined) setSleep(today.sleep_score ?? 7);
      if (today && today.mood !== undefined) setMood(today.mood ?? 7);
      if (today && today.energy !== undefined) setEnergy(today.energy ?? 7);
      if (today && today.weight !== undefined && today.weight !== null) setWeight(String(today.weight));
      setHistory(list || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const body: any = {
        date: todayStr(),
        hot_flashes: Math.round(hot),
        sleep_score: Math.round(sleep),
        mood: Math.round(mood),
        energy: Math.round(energy),
      };
      const w = parseFloat(weight);
      if (!isNaN(w)) body.weight = w;
      await api("/symptoms", { method: "POST", body });
      setSaved(true);
      await load();
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const dateLabel = (d: string) => d.slice(5);
  const todayISO = todayStr();
  const hasToday = history.some((h) => h.date === todayISO);
  const extended = hasToday ? history : [...history, { date: todayISO }];

  const chartPoints = (field: string) =>
    extended.map((h) => ({ x: dateLabel(h.date), y: h[field] ?? null }));

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.brandPrimary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID="track-screen">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.md,
          paddingBottom: spacing.xxxl,
          paddingHorizontal: spacing.lg,
        }}
      >
        <Text style={styles.h1}>Symptom tracker</Text>
        <Text style={styles.sub}>Log today's numbers. Patterns reveal themselves in a week.</Text>

        <View style={styles.card}>
          <SliderRow label="Hot flashes" value={hot} setValue={setHot} min={0} max={10} unit="" testID="slider-hot" />
          <SliderRow label="Sleep score" value={sleep} setValue={setSleep} min={1} max={10} unit="/10" testID="slider-sleep" />
          <SliderRow label="Mood" value={mood} setValue={setMood} min={1} max={10} unit="/10" testID="slider-mood" />
          <SliderRow label="Energy" value={energy} setValue={setEnergy} min={1} max={10} unit="/10" testID="slider-energy" />

          <Text style={styles.rowLabel}>Weight (optional)</Text>
          <TextInput
            style={styles.input}
            value={weight}
            onChangeText={setWeight}
            placeholder="kg"
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            testID="input-weight"
          />

          <TouchableOpacity
            onPress={save}
            disabled={saving}
            style={[styles.saveBtn, saving && { opacity: 0.6 }]}
            testID="save-symptoms-button"
          >
            {saving ? (
              <ActivityIndicator color={colors.onBrandPrimary} />
            ) : saved ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Check size={16} color={colors.onBrandPrimary} weight="bold" />
                <Text style={styles.saveText}>Saved</Text>
              </View>
            ) : (
              <Text style={styles.saveText}>Save today</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionLabel}>Last 14 days</Text>
        <View style={{ gap: spacing.md }}>
          <LineChartCard title="Hot flashes" points={chartPoints("hot_flashes")} max={10} testID="chart-hot" />
          <LineChartCard title="Sleep score" points={chartPoints("sleep_score")} min={1} max={10} unit="/10" testID="chart-sleep" />
          <LineChartCard title="Mood" points={chartPoints("mood")} min={1} max={10} unit="/10" testID="chart-mood" />
          <LineChartCard title="Energy" points={chartPoints("energy")} min={1} max={10} unit="/10" testID="chart-energy" />
          <LineChartCard
            title="Weight"
            points={chartPoints("weight")}
            min={Math.min(...history.map((h: any) => h.weight ?? 100)) - 1}
            max={Math.max(...history.map((h: any) => h.weight ?? 0)) + 1}
            unit="kg"
            testID="chart-weight"
          />
        </View>

        <View style={{ height: spacing.lg }} />
        <Disclaimer />
      </ScrollView>
    </View>
  );
}

function SliderRow({ label, value, setValue, min, max, unit, testID }: any) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{Math.round(value)}{unit}</Text>
      </View>
      <Slider
        testID={testID}
        value={value}
        onValueChange={setValue}
        minimumValue={min}
        maximumValue={max}
        step={1}
        minimumTrackTintColor={colors.brandPrimary}
        maximumTrackTintColor={colors.surfaceTertiary}
        thumbTintColor={colors.brandPrimary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  h1: { color: colors.onSurface, fontSize: 28, fontWeight: "700", letterSpacing: -0.5 },
  sub: { color: colors.muted, fontSize: 14, marginTop: spacing.xs, marginBottom: spacing.lg },
  sectionLabel: {
    color: colors.muted, fontSize: 11, letterSpacing: 2, fontWeight: "700",
    marginTop: spacing.lg, marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowLabel: { color: colors.onSurface, fontSize: 14, fontWeight: "600" },
  rowValue: { color: colors.brandPrimary, fontSize: 14, fontWeight: "700" },
  input: {
    backgroundColor: colors.surfaceTertiary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    color: colors.onSurface,
    fontSize: 15,
    marginTop: 6,
  },
  saveBtn: {
    backgroundColor: colors.brandPrimary,
    paddingVertical: 14,
    borderRadius: radius.pill,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  saveText: { color: colors.onBrandPrimary, fontWeight: "700", fontSize: 15 },
});
