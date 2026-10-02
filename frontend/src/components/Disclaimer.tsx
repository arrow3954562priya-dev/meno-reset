import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, spacing, radius } from "@/src/theme";

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.wrap, compact && styles.compact]} testID="medical-disclaimer">
      <Text style={styles.text}>
        ⚕ Educational only, not medical advice. Consult your clinician.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  compact: { paddingVertical: 6 },
  text: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "center",
    letterSpacing: 0.2,
  },
});
