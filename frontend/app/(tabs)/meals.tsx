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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check } from "phosphor-react-native";
import { colors, spacing, radius } from "@/src/theme";
import { api } from "@/src/api";
import { MEAL_PLAN, GROCERY_LIST } from "@/src/content";
import { Disclaimer } from "@/src/components/Disclaimer";

const BG = "https://images.unsplash.com/photo-1761315600943-d8a5bb0c499f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1Nzl8MHwxfHNlYXJjaHwyfHxoZWFsdGh5JTIwZnJlc2glMjBtZWFsJTIwZGFyayUyMGJhY2tncm91bmR8ZW58MHx8fHwxNzkwOTc4Nzg0fDA&ixlib=rb-4.1.0&q=85";

export default function Meals() {
  const insets = useSafeAreaInsets();
  const [dayIdx, setDayIdx] = useState(0);
  const [grocery, setGrocery] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const week = 1;

  const load = useCallback(async () => {
    try {
      const res = await api<any[]>("/grocery");
      const map: Record<string, boolean> = {};
      res.forEach((g) => { if (g.week === week) map[g.item] = !!g.checked; });
      setGrocery(map);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = async (item: string) => {
    const newVal = !grocery[item];
    setGrocery((p) => ({ ...p, [item]: newVal }));
    try {
      await api("/grocery/toggle", {
        method: "POST",
        body: { week, item, checked: newVal },
      });
    } catch {
      setGrocery((p) => ({ ...p, [item]: !newVal }));
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.brandPrimary} />
      </View>
    );
  }

  const meal = MEAL_PLAN[dayIdx];
  const groceryDone = Object.values(grocery).filter(Boolean).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID="meals-screen">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.md,
          paddingBottom: spacing.xxxl,
          paddingHorizontal: spacing.lg,
        }}
      >
        <Text style={styles.h1}>The Menopause Plate</Text>
        <Text style={styles.sub}>7-day plan. Protein, fiber, phytoestrogens, calcium, omega-3.</Text>

        {/* Nutrient pillars */}
        <View style={styles.pillarsRow}>
          {["Protein", "Fiber", "Omega-3", "Calcium", "Phyto"].map((p) => (
            <View key={p} style={styles.pillar}>
              <Text style={styles.pillarText}>{p}</Text>
            </View>
          ))}
        </View>

        {/* Day picker */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.daysRow}
        >
          {MEAL_PLAN.map((d, i) => (
            <TouchableOpacity
              key={d.day}
              onPress={() => setDayIdx(i)}
              style={[styles.dayChip, i === dayIdx && styles.dayChipOn]}
              testID={`meal-day-${d.day}`}
            >
              <Text style={[styles.dayChipText, i === dayIdx && styles.dayChipTextOn]}>{d.day}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Meal cards */}
        <View style={{ gap: spacing.md }}>
          <MealCard label="Breakfast" text={meal.breakfast} bg={BG} />
          <MealCard label="Lunch" text={meal.lunch} bg={BG} />
          <MealCard label="Dinner" text={meal.dinner} bg={BG} />
          <MealCard label="Snack" text={meal.snack} bg={BG} />
        </View>

        {/* Blood sugar rule */}
        <View style={styles.ruleCard}>
          <Text style={styles.ruleTitle}>Blood sugar rule</Text>
          <Text style={styles.ruleText}>Pair every carb with protein + fat. Naked toast spikes; toast + eggs + avocado steadies for hours.</Text>
        </View>

        {/* Soy safety */}
        <View style={[styles.ruleCard, { borderColor: colors.warning }]}>
          <Text style={[styles.ruleTitle, { color: colors.warning }]}>⚠ Soy safety</Text>
          <Text style={styles.ruleText}>If you have a history of ER+ breast cancer, speak with your oncologist before using concentrated isoflavone supplements. Whole-food soy is generally considered safe in moderation.</Text>
        </View>

        {/* Grocery list */}
        <View style={styles.sectionHead}>
          <Text style={styles.sectionLabel}>Weekly grocery</Text>
          <Text style={styles.sectionCount}>{groceryDone}/{GROCERY_LIST.length}</Text>
        </View>
        <View style={styles.groceryCard}>
          {GROCERY_LIST.map((item) => {
            const done = !!grocery[item];
            return (
              <TouchableOpacity
                key={item}
                style={styles.groceryRow}
                onPress={() => toggle(item)}
                testID={`grocery-${item}`}
                activeOpacity={0.7}
              >
                <View style={[styles.checkbox, done && styles.checkboxOn]}>
                  {done && <Check size={12} color={colors.onBrandPrimary} weight="bold" />}
                </View>
                <Text style={[styles.groceryText, done && styles.groceryTextDone]}>{item}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ height: spacing.lg }} />
        <Disclaimer />
      </ScrollView>
    </View>
  );
}

function MealCard({ label, text, bg }: { label: string; text: string; bg: string }) {
  return (
    <View style={styles.mealCard}>
      <Image source={{ uri: bg }} style={StyleSheet.absoluteFillObject} contentFit="cover" />
      <LinearGradient
        colors={["rgba(26,26,46,0.2)", "rgba(26,26,46,0.9)"]}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={{ padding: spacing.md }}>
        <Text style={styles.mealLabel}>{label.toUpperCase()}</Text>
        <Text style={styles.mealText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  h1: { color: colors.onSurface, fontSize: 28, fontWeight: "700", letterSpacing: -0.5 },
  sub: { color: colors.muted, fontSize: 14, marginTop: spacing.xs, marginBottom: spacing.lg },
  pillarsRow: { flexDirection: "row", gap: 6, marginBottom: spacing.lg, flexWrap: "wrap" },
  pillar: {
    backgroundColor: colors.brandTertiary,
    paddingHorizontal: spacing.md, paddingVertical: 6,
    borderRadius: radius.pill,
  },
  pillarText: { color: colors.onBrandTertiary, fontSize: 12, fontWeight: "700", letterSpacing: 0.5 },
  daysRow: { gap: spacing.sm, paddingBottom: spacing.md },
  dayChip: {
    width: 48, height: 48, borderRadius: 24,
    alignItems: "center", justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1, borderColor: colors.border,
    flexShrink: 0,
  },
  dayChipOn: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  dayChipText: { color: colors.onSurface, fontWeight: "600" },
  dayChipTextOn: { color: colors.onBrandPrimary },
  mealCard: {
    minHeight: 110,
    borderRadius: radius.lg,
    overflow: "hidden",
    justifyContent: "flex-end",
    borderWidth: 1,
    borderColor: colors.border,
  },
  mealLabel: { color: colors.brandPrimary, fontSize: 10, letterSpacing: 2, fontWeight: "700" },
  mealText: { color: colors.onSurface, fontSize: 15, fontWeight: "600", marginTop: 4 },
  ruleCard: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ruleTitle: { color: colors.onSurface, fontSize: 15, fontWeight: "700", marginBottom: 4 },
  ruleText: { color: colors.onSurfaceSecondary, fontSize: 13, lineHeight: 18 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.xl, marginBottom: spacing.sm },
  sectionLabel: { color: colors.muted, fontSize: 11, letterSpacing: 2, fontWeight: "700" },
  sectionCount: { color: colors.brandPrimary, fontSize: 13, fontWeight: "700" },
  groceryCard: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  groceryRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  checkbox: {
    width: 20, height: 20, borderRadius: 5,
    borderWidth: 1.5, borderColor: colors.borderStrong,
    marginRight: spacing.md, alignItems: "center", justifyContent: "center",
  },
  checkboxOn: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  groceryText: { color: colors.onSurface, fontSize: 14, flex: 1 },
  groceryTextDone: { color: colors.muted, textDecorationLine: "line-through" },
});
