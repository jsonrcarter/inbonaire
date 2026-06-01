import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import type { Order } from "@/lib/api";

interface OrderCardProps {
  order: Order;
}

const STATUS_COLOR: Record<string, string> = {
  PENDING: "#F59E0B",
  PREPARING: "#3B82F6",
  READY: "#10B981",
  DELIVERED: "#6B7280",
  COMPLETED: "#10B981",
  CANCELLED: "#EF4444",
  REJECTED: "#EF4444",
};

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Pending",
  PREPARING: "Preparing",
  READY: "Ready",
  DELIVERED: "Delivered",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
};

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return dateStr;
  }
}

export function OrderCard({ order }: OrderCardProps) {
  const colors = useColors();
  const status = order.status?.toUpperCase() ?? "PENDING";
  const statusColor = STATUS_COLOR[status] ?? colors.mutedForeground;
  const statusLabel = STATUS_LABEL[status] ?? order.status;
  const total = order.totalAmount ?? order.total;
  const totalNum = typeof total === "string" ? parseFloat(total) : total;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderRadius: colors.radius,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.idRow}>
          <Feather name="shopping-bag" size={16} color={colors.primary} />
          <Text style={[styles.orderId, { color: colors.foreground }]}>
            Order #{order.id}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}>
          <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
        </View>
      </View>

      {order.businessName ? (
        <Text style={[styles.businessName, { color: colors.mutedForeground }]}>
          {order.businessName}
        </Text>
      ) : null}

      {order.serviceType ? (
        <Text style={[styles.serviceType, { color: colors.mutedForeground }]}>
          {order.serviceType.replace(/_/g, " ")}
        </Text>
      ) : null}

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <Text style={[styles.date, { color: colors.mutedForeground }]}>
          {formatDate(order.createdAt)}
        </Text>
        {total !== undefined && total !== null ? (
          <Text style={[styles.total, { color: colors.foreground }]}>
            ${isNaN(totalNum ?? NaN) ? total : (totalNum ?? 0).toFixed(2)}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    gap: 8,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  idRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  orderId: {
    fontSize: 15,
    fontWeight: "600",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  businessName: {
    fontSize: 14,
    fontWeight: "500",
  },
  serviceType: {
    fontSize: 12,
    textTransform: "capitalize",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  date: {
    fontSize: 13,
  },
  total: {
    fontSize: 16,
    fontWeight: "700",
  },
});
