import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { colors, spacing, radius } from "@/src/theme";
import { useAuth } from "@/src/auth";
import { Disclaimer } from "@/src/components/Disclaimer";

export default function Signup() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signup } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr(null);
    if (!name.trim() || !email.trim() || password.length < 6) {
      setErr("Enter your name, a valid email, and a password (6+ chars).");
      return;
    }
    setBusy(true);
    try {
      await signup(email.trim(), password, name.trim());
      router.replace("/(tabs)");
    } catch (e: any) {
      setErr(e.message || "Could not create account");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <KeyboardAwareScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xl },
        ]}
        bottomOffset={spacing.xl}
      >
        <Text style={styles.brandPill}>JOIN THE RESET</Text>
        <Text style={styles.title}>Create account</Text>
        <Text style={styles.subtitle}>
          Your 6-week guided reset. Full access to all modules, no paywall.
        </Text>

        <View style={styles.field}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Sara"
            placeholderTextColor={colors.muted}
            value={name}
            onChangeText={setName}
            testID="signup-name-input"
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            testID="signup-email-input"
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="At least 6 characters"
            placeholderTextColor={colors.muted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            testID="signup-password-input"
          />
        </View>

        {err ? <Text style={styles.err}>{err}</Text> : null}

        <TouchableOpacity
          onPress={submit}
          disabled={busy}
          style={[styles.btnPrimary, busy && { opacity: 0.6 }]}
          testID="signup-submit-button"
        >
          {busy ? (
            <ActivityIndicator color={colors.onBrandPrimary} />
          ) : (
            <Text style={styles.btnPrimaryText}>Create account</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.footerLink}
          testID="go-to-login"
        >
          <Text style={styles.footerText}>
            Already have one?{" "}
            <Text style={{ color: colors.brandPrimary, fontWeight: "700" }}>Sign in</Text>
          </Text>
        </TouchableOpacity>

        <View style={{ height: spacing.lg }} />
        <Disclaimer />
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.xl },
  brandPill: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 2.5,
    fontWeight: "700",
    marginBottom: spacing.md,
  },
  title: {
    color: colors.onSurface,
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    marginTop: spacing.sm,
    marginBottom: spacing.xxl,
    lineHeight: 22,
  },
  field: { marginBottom: spacing.md },
  label: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  input: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    color: colors.onSurface,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  err: { color: colors.error, marginVertical: spacing.sm, fontSize: 13 },
  btnPrimary: {
    backgroundColor: colors.brandPrimary,
    paddingVertical: 16,
    borderRadius: radius.pill,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  btnPrimaryText: { color: colors.onBrandPrimary, fontWeight: "700", fontSize: 16 },
  footerLink: { alignItems: "center", marginTop: spacing.xl },
  footerText: { color: colors.muted, fontSize: 14 },
});
