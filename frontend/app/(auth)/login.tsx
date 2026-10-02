import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Linking,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import * as ExpoLinking from "expo-linking";
import { useRouter } from "expo-router";
import { colors, spacing, radius } from "@/src/theme";
import { useAuth } from "@/src/auth";
import { Disclaimer } from "@/src/components/Disclaimer";

WebBrowser.maybeCompleteAuthSession();

const HERO = "https://images.unsplash.com/photo-1658998765621-2cf0f12e059f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2OTV8MHwxfHNlYXJjaHwzfHxhYnN0cmFjdCUyMHdhcm0lMjBwZWFjaCUyMGNhbG0lMjBncmFkaWVudHxlbnwwfHx8fDE3OTA5Nzg3ODR8MA&ixlib=rb-4.1.0&q=85";

const processedSessions = new Set<string>();

export default function Login() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { login, loginWithSessionId } = useAuth();
  const [email, setEmail] = useState("sara@example.com");
  const [password, setPassword] = useState("password123");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const latestDeepLinkUrl = useRef<string | null>(null);

  // Capture any deep-link URL that arrives while opening the auth session
  useEffect(() => {
    const sub = ExpoLinking.addEventListener("url", (ev) => {
      latestDeepLinkUrl.current = ev.url;
    });
    return () => sub.remove();
  }, []);

  const extractSessionId = (url: string | null | undefined): string | null => {
    if (!url) return null;
    const m = url.match(/[?#&]session_id=([^&#]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  };

  const handleSubmit = async () => {
    setErr(null);
    if (!email.trim() || !password) {
      setErr("Please enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)");
    } catch (e: any) {
      setErr(e.message || "Login failed");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setErr(null);
    setGoogleBusy(true);
    try {
      const redirectUrl =
        Platform.OS === "web" ? window.location.origin + "/" : ExpoLinking.createURL("");
      const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;

      if (Platform.OS === "web") {
        window.location.href = authUrl;
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
      let urlToCheck: string | null = null;
      if (result.type === "success" && (result as any).url) {
        urlToCheck = (result as any).url;
      }
      if (!urlToCheck) urlToCheck = latestDeepLinkUrl.current;
      if (!urlToCheck) urlToCheck = await Linking.getInitialURL();

      const sid = extractSessionId(urlToCheck);
      if (!sid) {
        setGoogleBusy(false);
        return; // user cancelled
      }
      if (processedSessions.has(sid)) {
        setGoogleBusy(false);
        return;
      }
      processedSessions.add(sid);
      await loginWithSessionId(sid);
      router.replace("/(tabs)");
    } catch (e: any) {
      setErr(e.message || "Google sign-in failed");
    } finally {
      setGoogleBusy(false);
    }
  };

  // On web, also detect session_id from URL after redirect back
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const url = window.location.href;
    const sid = extractSessionId(url);
    if (sid && !processedSessions.has(sid)) {
      processedSessions.add(sid);
      (async () => {
        try {
          await loginWithSessionId(sid);
          // Clean URL
          const clean = window.location.origin + window.location.pathname;
          window.history.replaceState(window.history.state, "", clean);
          router.replace("/(tabs)");
        } catch (e: any) {
          setErr(e.message || "Google sign-in failed");
        }
      })();
    }
  }, [loginWithSessionId, router]);

  return (
    <View style={styles.root}>
      <Image source={{ uri: HERO }} style={StyleSheet.absoluteFillObject} contentFit="cover" />
      <LinearGradient
        colors={["rgba(26,26,46,0.5)", "rgba(26,26,46,0.95)", colors.surface]}
        style={StyleSheet.absoluteFillObject}
      />
      <KeyboardAwareScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xxxl, paddingBottom: insets.bottom + spacing.xl }]}
        bottomOffset={spacing.xl}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.brandPill}>THE MENOPAUSE RESET KIT</Text>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>
          A 6-week guided reset for your symptoms, energy, and sleep.
        </Text>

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
            testID="login-email-input"
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="••••••••"
            placeholderTextColor={colors.muted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            testID="login-password-input"
          />
        </View>

        {err ? <Text style={styles.err} testID="login-error">{err}</Text> : null}

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={busy}
          style={[styles.btnPrimary, busy && { opacity: 0.6 }]}
          testID="login-submit-button"
        >
          {busy ? (
            <ActivityIndicator color={colors.onBrandPrimary} />
          ) : (
            <Text style={styles.btnPrimaryText}>Sign in</Text>
          )}
        </TouchableOpacity>

        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

        <TouchableOpacity
          onPress={handleGoogle}
          disabled={googleBusy}
          style={styles.btnGhost}
          testID="login-google-button"
        >
          {googleBusy ? (
            <ActivityIndicator color={colors.onSurface} />
          ) : (
            <Text style={styles.btnGhostText}>Continue with Google</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/(auth)/signup")}
          style={styles.footerLink}
          testID="go-to-signup"
        >
          <Text style={styles.footerText}>
            New here?{" "}
            <Text style={{ color: colors.brandPrimary, fontWeight: "700" }}>Create account</Text>
          </Text>
        </TouchableOpacity>

        <View style={{ height: spacing.lg }} />
        <Disclaimer />
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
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
  err: {
    color: colors.error,
    marginVertical: spacing.sm,
    fontSize: 13,
  },
  btnPrimary: {
    backgroundColor: colors.brandPrimary,
    paddingVertical: 16,
    borderRadius: radius.pill,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  btnPrimaryText: { color: colors.onBrandPrimary, fontWeight: "700", fontSize: 16 },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: spacing.lg,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.muted, marginHorizontal: spacing.md, fontSize: 12 },
  btnGhost: {
    paddingVertical: 15,
    borderRadius: radius.pill,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  btnGhostText: { color: colors.onSurface, fontWeight: "600", fontSize: 15 },
  footerLink: { alignItems: "center", marginTop: spacing.xl },
  footerText: { color: colors.muted, fontSize: 14 },
});
