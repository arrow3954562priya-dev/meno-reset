// Design tokens for The Menopause Reset Kit. Dark theme only.
import { useMemo } from "react";
import { Appearance, StyleSheet, useColorScheme } from "react-native";

export type ColorScheme = "light" | "dark";

const dark = {
  surface: "#1A1A2E",
  onSurface: "#FFFFFF",
  surfaceSecondary: "#252542",
  onSurfaceSecondary: "#F5F5F7",
  surfaceTertiary: "#333355",
  onSurfaceTertiary: "#E0E0E6",
  surfaceInverse: "#FF9E80",
  onSurfaceInverse: "#1A1A2E",
  muted: "#9A9AB3",

  brand: "#FF9E80",
  onBrand: "#1A1A2E",
  brandPrimary: "#FF9E80",
  onBrandPrimary: "#1A1A2E",
  brandSecondary: "#FFB085",
  onBrandSecondary: "#1A1A2E",
  brandTertiary: "#453238",
  onBrandTertiary: "#FF9E80",

  success: "#34C759",
  onSuccess: "#FFFFFF",
  warning: "#FF9500",
  onWarning: "#FFFFFF",
  error: "#FF3B30",
  onError: "#FFFFFF",
  info: "#64D2FF",
  onInfo: "#1A1A2E",

  border: "#31314C",
  borderStrong: "#4A4A70",
  divider: "#31314C",
};

export type ThemeColors = typeof dark;

export const defaultScheme = "dark" satisfies ColorScheme;

export const themes: { light?: ThemeColors; dark: ThemeColors } = { dark };

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  xl: 28,
  pill: 999,
};

export const typography = {
  display: "Fraunces_600SemiBold",
  displayBold: "Fraunces_700Bold",
  body: "System",
};

export function setColorScheme(scheme: ColorScheme | null) {
  Appearance.setColorScheme?.(scheme ?? "unspecified");
}

setColorScheme("dark");

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  const system = useColorScheme();
  const scheme: ColorScheme = "dark";
  return { scheme, colors: themes.dark };
}

export function makeStyles<T extends StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>>(
  factory: (colors: ThemeColors) => T & StyleSheet.NamedStyles<any>,
): () => T {
  return function useStyles(): T {
    const { colors } = useTheme();
    return useMemo(() => StyleSheet.create(factory(colors)), [colors]);
  };
}

export const colors = dark;
