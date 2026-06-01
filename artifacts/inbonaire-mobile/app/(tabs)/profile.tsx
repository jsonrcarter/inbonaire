import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { useTheme } from "@/contexts/ThemeContext";
import type { ThemeKey } from "@/constants/colors";

const THEMES: { key: ThemeKey; icon: React.ComponentProps<typeof Feather>["name"]; label: string }[] = [
  { key: "light", icon: "sun", label: "Light" },
  { key: "dark", icon: "moon", label: "Dark" },
  { key: "sunset", icon: "sunset", label: "Sunset" },
];

function ThemePicker() {
  const colors = useColors();
  const { theme, setTheme } = useTheme();

  return (
    <View style={[styles.themeCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.themeTitle, { color: colors.mutedForeground }]}>Appearance</Text>
      <View style={styles.themeRow}>
        {THEMES.map((t) => {
          const active = theme === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setTheme(t.key);
              }}
              style={[
                styles.themeBtn,
                {
                  backgroundColor: active ? colors.primary : colors.muted,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Feather
                name={t.icon}
                size={16}
                color={active ? colors.primaryForeground : colors.mutedForeground}
              />
              <Text
                style={[
                  styles.themeBtnLabel,
                  { color: active ? colors.primaryForeground : colors.mutedForeground },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function LoginForm() {
  const colors = useColors();
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!identifier.trim() || !password) {
      setError("Please enter your email and password");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await login(identifier.trim(), password);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      setError(err?.message ?? "Invalid credentials");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.loginContainer}>
      <View style={styles.logoBlock}>
        <View style={[styles.logoCircle, { backgroundColor: colors.primary }]}>
          <Feather name="map-pin" size={32} color={colors.primaryForeground} />
        </View>
        <Text style={[styles.loginTitle, { color: colors.foreground }]}>Welcome back</Text>
        <Text style={[styles.loginSubtitle, { color: colors.mutedForeground }]}>
          Sign in to your inBonaire account
        </Text>
      </View>

      {error ? (
        <View style={[styles.errorBox, { backgroundColor: "#FEE2E2", borderRadius: colors.radius }]}>
          <Feather name="alert-circle" size={14} color={colors.destructive} />
          <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.form}>
        <View
          style={[
            styles.inputWrapper,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <Feather name="user" size={18} color={colors.mutedForeground} />
          <TextInput
            placeholder="Email or username"
            placeholderTextColor={colors.mutedForeground}
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            keyboardType="email-address"
            style={[styles.input, { color: colors.foreground }]}
            testID="login-identifier"
          />
        </View>

        <View
          style={[
            styles.inputWrapper,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <Feather name="lock" size={18} color={colors.mutedForeground} />
          <TextInput
            placeholder="Password"
            placeholderTextColor={colors.mutedForeground}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            style={[styles.input, { color: colors.foreground }]}
            testID="login-password"
          />
          <Pressable onPress={() => setShowPassword(!showPassword)}>
            <Feather
              name={showPassword ? "eye-off" : "eye"}
              size={18}
              color={colors.mutedForeground}
            />
          </Pressable>
        </View>

        <Pressable
          onPress={handleLogin}
          disabled={loading}
          style={({ pressed }) => [
            styles.loginBtn,
            {
              backgroundColor: colors.primary,
              borderRadius: colors.radius,
              opacity: pressed || loading ? 0.8 : 1,
            },
          ]}
          testID="login-submit"
        >
          <Text style={[styles.loginBtnText, { color: colors.primaryForeground }]}>
            {loading ? "Signing in…" : "Sign In"}
          </Text>
        </Pressable>
      </View>

      <ThemePicker />
    </View>
  );
}

function ProfileView() {
  const colors = useColors();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    if (Platform.OS !== "web") {
      Alert.alert("Sign out", "Are you sure you want to sign out?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign out",
          style: "destructive",
          onPress: async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            await logout();
          },
        },
      ]);
    } else {
      await logout();
    }
  };

  const infoItems = [
    { icon: "mail" as const, label: "Email", value: user?.email ?? "—" },
    { icon: "user" as const, label: "Username", value: user?.username ?? "—" },
    { icon: "hash" as const, label: "Account ID", value: user?.accountId ?? String(user?.id ?? "—") },
    { icon: "shield" as const, label: "Role", value: user?.role ?? "CONSUMER" },
  ];

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <View style={styles.profileHeader}>
        {user?.profileImageUrl ? (
          <Image
            source={{ uri: user.profileImageUrl }}
            style={[styles.avatar, { borderColor: colors.primary }]}
          />
        ) : (
          <View style={[styles.avatarPlaceholder, { backgroundColor: colors.primary }]}>
            <Text style={[styles.avatarInitial, { color: colors.primaryForeground }]}>
              {(user?.name ?? user?.username ?? "U")[0]?.toUpperCase()}
            </Text>
          </View>
        )}
        <Text style={[styles.userName, { color: colors.foreground }]}>
          {user?.name ?? user?.username ?? "User"}
        </Text>
        <View style={[styles.accountIdBadge, { backgroundColor: colors.muted, borderRadius: colors.radius }]}>
          <Feather name="map-pin" size={12} color={colors.primary} />
          <Text style={[styles.accountIdText, { color: colors.mutedForeground }]}>
            inBonaire Member
          </Text>
        </View>
      </View>

      <View style={[styles.infoCard, { backgroundColor: colors.card, borderRadius: colors.radius, borderColor: colors.border }]}>
        {infoItems.map((item, idx) => (
          <View key={item.label}>
            <View style={styles.infoRow}>
              <View style={styles.infoLeft}>
                <Feather name={item.icon} size={16} color={colors.primary} />
                <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>
                  {item.label}
                </Text>
              </View>
              <Text style={[styles.infoValue, { color: colors.foreground }]} numberOfLines={1}>
                {item.value}
              </Text>
            </View>
            {idx < infoItems.length - 1 ? (
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
            ) : null}
          </View>
        ))}
      </View>

      <ThemePicker />

      <Pressable
        onPress={handleLogout}
        style={({ pressed }) => [
          styles.logoutBtn,
          {
            backgroundColor: colors.card,
            borderRadius: colors.radius,
            borderColor: colors.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
        testID="logout-button"
      >
        <Feather name="log-out" size={18} color={colors.destructive} />
        <Text style={[styles.logoutText, { color: colors.destructive }]}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, isLoading } = useAuth();

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topInset + 16 }]}>
        <Text style={[styles.pageTitle, { color: colors.foreground }]}>Profile</Text>
      </View>
      <View style={[styles.content, { paddingBottom: bottomInset + 100 }]}>
        {isLoading ? (
          <View style={styles.centered}>
            <Feather name="loader" size={28} color={colors.mutedForeground} />
          </View>
        ) : user ? (
          <ProfileView />
        ) : (
          <LoginForm />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  loginContainer: {
    flex: 1,
    gap: 24,
    paddingTop: 16,
  },
  logoBlock: {
    alignItems: "center",
    gap: 8,
  },
  logoCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  loginTitle: {
    fontSize: 24,
    fontWeight: "700",
  },
  loginSubtitle: {
    fontSize: 14,
    textAlign: "center",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    flex: 1,
  },
  form: {
    gap: 12,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    padding: 0,
  },
  loginBtn: {
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 4,
  },
  loginBtnText: {
    fontSize: 16,
    fontWeight: "600",
  },
  themeCard: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    gap: 12,
    marginBottom: 16,
  },
  themeTitle: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  themeRow: {
    flexDirection: "row",
    gap: 8,
  },
  themeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  themeBtnLabel: {
    fontSize: 13,
    fontWeight: "500",
  },
  profileHeader: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 8,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 3,
  },
  avatarPlaceholder: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontSize: 36,
    fontWeight: "700",
  },
  userName: {
    fontSize: 22,
    fontWeight: "700",
  },
  accountIdBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  accountIdText: {
    fontSize: 13,
    fontWeight: "500",
  },
  infoCard: {
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    gap: 12,
  },
  infoLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  infoLabel: {
    fontSize: 14,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "500",
    flex: 1,
    textAlign: "right",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 16,
    borderWidth: 1,
    marginBottom: 24,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: "600",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
