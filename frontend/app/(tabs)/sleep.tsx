import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useSharedValue,
  withTiming,
  withSequence,
  Easing,
  useAnimatedStyle,
  cancelAnimation,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Play, Pause, Moon } from "phosphor-react-native";
import { colors, spacing, radius } from "@/src/theme";
import { MODULES } from "@/src/content";
import { Disclaimer } from "@/src/components/Disclaimer";

const PHASES = [
  { label: "Breathe in", seconds: 4 },
  { label: "Hold", seconds: 7 },
  { label: "Breathe out", seconds: 8 },
];

export default function Sleep() {
  const insets = useSafeAreaInsets();
  const [running, setRunning] = useState(false);
  const [cycle, setCycle] = useState(1);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [count, setCount] = useState(PHASES[0].seconds);
  const scale = useSharedValue(0.6);
  const timerRef = useRef<any>(null);

  const sleepModule = MODULES.find((m) => m.id === 5)!;

  const stop = () => {
    setRunning(false);
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    cancelAnimation(scale);
    scale.value = withTiming(0.6, { duration: 400 });
    setPhaseIdx(0);
    setCount(PHASES[0].seconds);
    setCycle(1);
  };

  const start = () => {
    setRunning(true);
    // start first phase animation
    animatePhase(0);
    tick();
  };

  const animatePhase = (idx: number) => {
    const p = PHASES[idx];
    const duration = p.seconds * 1000;
    if (idx === 0) {
      scale.value = withTiming(1, { duration, easing: Easing.inOut(Easing.ease) });
    } else if (idx === 1) {
      // Hold - keep at 1
      scale.value = withTiming(1, { duration: 50 });
    } else {
      scale.value = withTiming(0.6, { duration, easing: Easing.inOut(Easing.ease) });
    }
  };

  const tick = () => {
    let localPhase = 0;
    let localCount = PHASES[0].seconds;
    let localCycle = 1;
    setPhaseIdx(localPhase);
    setCount(localCount);
    setCycle(localCycle);
    timerRef.current = setInterval(() => {
      localCount -= 1;
      if (localCount <= 0) {
        localPhase = (localPhase + 1) % PHASES.length;
        if (localPhase === 0) {
          localCycle += 1;
          if (localCycle > 3) {
            // done
            stop();
            return;
          }
        }
        localCount = PHASES[localPhase].seconds;
        animatePhase(localPhase);
      }
      setPhaseIdx(localPhase);
      setCount(localCount);
      setCycle(localCycle);
    }, 1000);
  };

  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID="sleep-screen">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.md,
          paddingBottom: spacing.xxxl,
          paddingHorizontal: spacing.lg,
        }}
      >
        <Text style={styles.h1}>Sleep & mind</Text>
        <Text style={styles.sub}>CBT-I, night-sweat toolkit, breathwork, brain-fog drills.</Text>

        {/* Feel-good hero */}
        <View style={styles.heroCard}>
          <Image
            source={require("../../assets/images/calm-woman.png")}
            style={StyleSheet.absoluteFillObject}
            contentFit="cover"
          />
          <LinearGradient
            colors={["rgba(26,26,46,0.1)", "rgba(26,26,46,0.55)", "rgba(26,26,46,0.9)"]}
            style={StyleSheet.absoluteFillObject}
          />
          <View style={styles.heroBody}>
            <Text style={styles.heroQuote}>"Deep rest is the foundation of every reset."</Text>
            <Text style={styles.heroMeta}>Module 5 · Night routine</Text>
          </View>
        </View>

        {/* Breathwork */}
        <View style={styles.breathCard}>
          <Text style={styles.breathTitle}>4-7-8 breathwork</Text>
          <Text style={styles.breathMeta}>Cycle {cycle} of 3</Text>

          <View style={styles.breathCircle}>
            <Animated.View style={[styles.breathAnim, animStyle]} />
            <View style={styles.breathCenter}>
              <Text style={styles.breathPhase}>{PHASES[phaseIdx].label}</Text>
              <Text style={styles.breathCount}>{count}</Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={running ? stop : start}
            style={styles.playBtn}
            testID="breath-play-button"
          >
            {running ? (
              <>
                <Pause size={18} color={colors.onBrandPrimary} weight="fill" />
                <Text style={styles.playText}>Stop</Text>
              </>
            ) : (
              <>
                <Play size={18} color={colors.onBrandPrimary} weight="fill" />
                <Text style={styles.playText}>Begin</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* CBT-I */}
        <Text style={styles.sectionLabel}>CBT-I essentials</Text>
        <View style={styles.card}>
          {[
            "Fixed wake time, 7 days a week.",
            "Bed is for sleep only.",
            "Up and out if awake >20 min.",
            "Caffeine delay: 90 min after waking.",
            "Keep a short sleep diary — the pattern is medicine.",
          ].map((t, i) => (
            <View key={i} style={styles.cbtRow}>
              <Text style={styles.cbtNum}>{i + 1}</Text>
              <Text style={styles.cbtText}>{t}</Text>
            </View>
          ))}
        </View>

        {/* Night sweat toolkit */}
        <Text style={styles.sectionLabel}>Night-sweat toolkit</Text>
        <View style={styles.card}>
          {sleepModule.sections.find((s) => s.heading.includes("Night"))?.body.split(". ").filter(Boolean).map((line, i) => (
            <View key={i} style={styles.bullet}>
              <Moon size={14} color={colors.brandPrimary} weight="duotone" />
              <Text style={styles.bulletText}>{line.replace(/\.$/, "")}</Text>
            </View>
          ))}
        </View>

        {/* Audio placeholder */}
        <View style={styles.audioCard}>
          <Text style={styles.audioTitle}>🎧 Guided audio</Text>
          <Text style={styles.audioText}>Guided body-scan and sleep stories will arrive in a future update.</Text>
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
  heroCard: {
    height: 220,
    borderRadius: radius.xl,
    overflow: "hidden",
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "flex-end",
  },
  heroBody: { padding: spacing.lg },
  heroQuote: {
    color: colors.onSurface,
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 24,
    letterSpacing: -0.2,
  },
  heroMeta: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "700",
    marginTop: 6,
  },
  breathCard: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  breathTitle: { color: colors.onSurface, fontSize: 20, fontWeight: "700" },
  breathMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  breathCircle: {
    width: 240, height: 240,
    alignItems: "center", justifyContent: "center",
    marginVertical: spacing.lg,
  },
  breathAnim: {
    position: "absolute",
    width: 220, height: 220,
    borderRadius: 110,
    backgroundColor: colors.brandTertiary,
    borderWidth: 2,
    borderColor: colors.brandPrimary,
  },
  breathCenter: { alignItems: "center" },
  breathPhase: { color: colors.onSurface, fontSize: 18, fontWeight: "600" },
  breathCount: { color: colors.brandPrimary, fontSize: 46, fontWeight: "700" },
  playBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: colors.brandPrimary,
    paddingHorizontal: spacing.xl, paddingVertical: 12,
    borderRadius: radius.pill,
  },
  playText: { color: colors.onBrandPrimary, fontWeight: "700", fontSize: 15 },
  sectionLabel: { color: colors.muted, fontSize: 11, letterSpacing: 2, fontWeight: "700", marginTop: spacing.xl, marginBottom: spacing.sm },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cbtRow: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 8, gap: spacing.md },
  cbtNum: {
    color: colors.brandPrimary, fontWeight: "700",
    width: 22, textAlign: "center",
  },
  cbtText: { color: colors.onSurface, fontSize: 14, flex: 1, lineHeight: 20 },
  bullet: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, paddingVertical: 6 },
  bulletText: { color: colors.onSurfaceSecondary, fontSize: 13, flex: 1, lineHeight: 20 },
  audioCard: {
    backgroundColor: colors.brandTertiary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
  },
  audioTitle: { color: colors.brandPrimary, fontSize: 15, fontWeight: "700", marginBottom: 4 },
  audioText: { color: colors.onSurfaceSecondary, fontSize: 13, lineHeight: 18 },
});
