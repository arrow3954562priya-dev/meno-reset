import { Redirect } from "expo-router";
import { useAuth } from "@/src/auth";
import { View, ActivityIndicator } from "react-native";
import { colors } from "@/src/theme";

export default function Index() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.brandPrimary} />
      </View>
    );
  }
  return user ? <Redirect href="/(tabs)" /> : <Redirect href="/(auth)/login" />;
}
