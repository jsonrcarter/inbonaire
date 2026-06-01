import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SkeletonCard } from "@/components/SkeletonCard";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { getWalletBalance, getWalletTransactions, type WalletTransaction } from "@/lib/api";

const TX_ICONS: Record<string, string> = {
  TOP_UP: "arrow-down-circle",
  PAYMENT: "arrow-up-circle",
  REFUND: "rotate-ccw",
  TRANSFER: "send",
  REWARD: "gift",
};

function TxIcon({ type, color }: { type: string; color: string }) {
  const icon = (TX_ICONS[type?.toUpperCase()] ?? "circle") as any;
  return <Feather name={icon} size={22} color={color} />;
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en", { month: "short", day: "numeric" });
  } catch {
    return dateStr;
  }
}

export default function WalletScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : 0;

  const {
    data: balance,
    isLoading: balanceLoading,
    refetch: refetchBalance,
  } = useQuery({
    queryKey: ["wallet", "balance"],
    queryFn: getWalletBalance,
    enabled: !!user,
    staleTime: 15_000,
  });

  const {
    data: transactions = [],
    isLoading: txLoading,
    refetch: refetchTx,
  } = useQuery<WalletTransaction[]>({
    queryKey: ["wallet", "transactions", user?.id],
    queryFn: () => getWalletTransactions(user!.id),
    enabled: !!user,
    staleTime: 15_000,
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchBalance(), refetchTx()]);
    setRefreshing(false);
  };

  const balanceNum =
    balance?.balance !== undefined
      ? typeof balance.balance === "string"
        ? parseFloat(balance.balance)
        : balance.balance
      : null;

  if (!user) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: topInset + 16 }]}>
          <Text style={[styles.title, { color: colors.foreground }]}>inWallet</Text>
        </View>
        <View style={styles.centered}>
          <Feather name="lock" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Sign in to view wallet</Text>
          <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
            Log in to see your inWallet balance
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={transactions}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: bottomInset + 100 }}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!!transactions.length}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={[styles.header, { paddingTop: topInset + 16 }]}>
              <Text style={[styles.title, { color: colors.foreground }]}>inWallet</Text>
            </View>
            <View style={styles.cardWrapper}>
              <LinearGradient
                colors={["#FFA500", "#FF6B00"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.balanceCard, { borderRadius: colors.radius * 2 }]}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.cardLabel}>Available Balance</Text>
                  <Feather name="credit-card" size={22} color="rgba(255,255,255,0.8)" />
                </View>
                {balanceLoading ? (
                  <SkeletonCard
                    height={40}
                    width="60%"
                    borderRadius={8}
                    style={{ marginTop: 8, backgroundColor: "rgba(255,255,255,0.3)" }}
                  />
                ) : (
                  <Text style={styles.balanceAmount}>
                    ${balanceNum !== null && !isNaN(balanceNum) ? balanceNum.toFixed(2) : "0.00"}
                  </Text>
                )}
                <Text style={styles.cardSub}>inBonaire Digital Wallet</Text>
              </LinearGradient>
            </View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Transactions
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const amount =
            typeof item.amount === "string" ? parseFloat(item.amount) : item.amount;
          const isCredit = item.type?.toUpperCase() === "TOP_UP" || item.type?.toUpperCase() === "REFUND" || item.type?.toUpperCase() === "REWARD";
          return (
            <View
              style={[
                styles.txRow,
                {
                  backgroundColor: colors.card,
                  borderRadius: colors.radius,
                  borderColor: colors.border,
                  marginHorizontal: 16,
                  marginBottom: 8,
                },
              ]}
            >
              <View
                style={[
                  styles.txIcon,
                  { backgroundColor: isCredit ? "#D1FAE5" : "#FEE2E2" },
                ]}
              >
                <TxIcon type={item.type} color={isCredit ? "#10B981" : "#EF4444"} />
              </View>
              <View style={styles.txInfo}>
                <Text style={[styles.txDesc, { color: colors.foreground }]} numberOfLines={1}>
                  {item.description ?? item.note ?? item.type}
                </Text>
                <Text style={[styles.txDate, { color: colors.mutedForeground }]}>
                  {formatDate(item.createdAt)}
                </Text>
              </View>
              <Text
                style={[
                  styles.txAmount,
                  { color: isCredit ? "#10B981" : "#EF4444" },
                ]}
              >
                {isCredit ? "+" : "-"}${isNaN(amount) ? item.amount : Math.abs(amount).toFixed(2)}
              </Text>
            </View>
          );
        }}
        ListEmptyComponent={
          txLoading ? (
            <View style={{ paddingHorizontal: 16, gap: 8 }}>
              {[1, 2, 3].map((i) => (
                <SkeletonCard key={i} height={64} borderRadius={colors.radius} />
              ))}
            </View>
          ) : (
            <View style={styles.centered}>
              <Feather name="inbox" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                No transactions yet
              </Text>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  cardWrapper: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  balanceCard: {
    padding: 24,
    gap: 4,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: "rgba(255,255,255,0.8)",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  balanceAmount: {
    fontSize: 42,
    fontWeight: "700",
    color: "#FFFFFF",
    marginTop: 8,
  },
  cardSub: {
    fontSize: 12,
    color: "rgba(255,255,255,0.7)",
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderWidth: 1,
    gap: 12,
  },
  txIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  txInfo: {
    flex: 1,
  },
  txDesc: {
    fontSize: 14,
    fontWeight: "500",
  },
  txDate: {
    fontSize: 12,
    marginTop: 2,
  },
  txAmount: {
    fontSize: 16,
    fontWeight: "700",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
  },
  emptyDesc: {
    fontSize: 14,
    textAlign: "center",
  },
});
