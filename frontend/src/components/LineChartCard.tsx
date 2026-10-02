import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Polyline, Line, Circle } from "react-native-svg";
import { colors, radius, spacing } from "@/src/theme";

type Point = { x: string; y: number | null };

export function LineChartCard({
  title,
  points,
  max = 10,
  min = 0,
  unit = "",
  testID,
}: {
  title: string;
  points: Point[];
  max?: number;
  min?: number;
  unit?: string;
  testID?: string;
}) {
  const w = 300;
  const h = 120;
  const pad = { l: 24, r: 10, t: 10, b: 20 };
  const valued = points.filter((p) => p.y !== null) as { x: string; y: number }[];

  const toX = (i: number) =>
    pad.l + (i * (w - pad.l - pad.r)) / Math.max(1, points.length - 1);
  const toY = (v: number) =>
    pad.t + (h - pad.t - pad.b) * (1 - (v - min) / Math.max(1, max - min));

  const linePoints = points
    .map((p, i) => (p.y === null ? null : `${toX(i)},${toY(p.y)}`))
    .filter(Boolean)
    .join(" ");

  const latest = valued[valued.length - 1]?.y;

  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.value}>
          {latest !== undefined ? `${latest}${unit}` : "—"}
        </Text>
      </View>
      <Svg width={w} height={h}>
        {[0, 0.25, 0.5, 0.75, 1].map((g) => (
          <Line
            key={g}
            x1={pad.l}
            x2={w - pad.r}
            y1={pad.t + (h - pad.t - pad.b) * g}
            y2={pad.t + (h - pad.t - pad.b) * g}
            stroke={colors.border}
            strokeWidth={0.5}
          />
        ))}
        {linePoints && (
          <Polyline
            points={linePoints}
            fill="none"
            stroke={colors.brandPrimary}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {points.map((p, i) =>
          p.y === null ? null : (
            <Circle
              key={i}
              cx={toX(i)}
              cy={toY(p.y)}
              r={3}
              fill={colors.brandPrimary}
            />
          ),
        )}
      </Svg>
      <View style={styles.xLabels}>
        {points.map((p, i) => (
          <Text key={i} style={styles.xLabel} numberOfLines={1}>
            {i % Math.ceil(points.length / 5) === 0 ? p.x : ""}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: spacing.sm,
  },
  title: { color: colors.onSurface, fontSize: 15, fontWeight: "600" },
  value: { color: colors.brandPrimary, fontSize: 18, fontWeight: "700" },
  xLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  xLabel: { color: colors.muted, fontSize: 10, flex: 1, textAlign: "center" },
});
