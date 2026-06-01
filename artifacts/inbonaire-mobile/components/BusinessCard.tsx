import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";
import type { Business } from "@/lib/api";

interface BusinessCardProps {
  business: Business;
  onPress: () => void;
}

function isBusinessOpen(business: Business): boolean | null {
  if (typeof business.isOpen === "boolean") return business.isOpen;
  if (!business.openingHours) return null;
  try {
    const now = new Date();
    const day = now.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase();
    const hours = business.openingHours as Record<string, { open: string; close: string }>;
    const todayHours = hours[day];
    if (!todayHours) return null;
    const [oh, om] = todayHours.open.split(":").map(Number);
    const [ch, cm] = todayHours.close.split(":").map(Number);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    return nowMin >= oh * 60 + (om ?? 0) && nowMin < ch * 60 + (cm ?? 0);
  } catch {
    return null;
  }
}

export function BusinessCard({ business, onPress }: BusinessCardProps) {
  const colors = useColors();
  const imageUrl = business.coverImageUrl ?? business.imageUrl ?? business.profileImageUrl;
  const openStatus = isBusinessOpen(business);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderRadius: colors.radius,
          borderColor: colors.border,
          opacity: pressed ? 0.92 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
      testID="business-card"
    >
      <View style={[styles.imageContainer, { borderRadius: colors.radius, backgroundColor: colors.muted }]}>
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={[styles.image, { borderTopLeftRadius: colors.radius, borderTopRightRadius: colors.radius }]}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: colors.muted }]}>
            <Feather name="shopping-bag" size={28} color={colors.mutedForeground} />
          </View>
        )}
        {business.category ? (
          <View style={[styles.badge, { backgroundColor: colors.primary }]}>
            <Text style={[styles.badgeText, { color: colors.primaryForeground }]}>
              {business.category}
            </Text>
          </View>
        ) : null}
        {openStatus !== null ? (
          <View
            style={[
              styles.openBadge,
              { backgroundColor: openStatus ? "#10B981" : "#F97316" },
            ]}
          >
            <View style={[styles.openDot, { backgroundColor: "#FFFFFF" }]} />
            <Text style={styles.openBadgeText}>
              {openStatus ? "Open" : "Closed"}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
          {business.name}
        </Text>
        {business.description ? (
          <Text style={[styles.description, { color: colors.mutedForeground }]} numberOfLines={2}>
            {business.description}
          </Text>
        ) : null}
        <View style={styles.meta}>
          {business.rating ? (
            <View style={styles.ratingRow}>
              <Feather name="star" size={12} color={colors.primary} />
              <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                {" "}{Number(business.rating).toFixed(1)}
              </Text>
            </View>
          ) : null}
          {business.deliveryTime ? (
            <View style={styles.ratingRow}>
              <Feather name="clock" size={12} color={colors.mutedForeground} />
              <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                {" "}{business.deliveryTime}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    overflow: "hidden",
    marginBottom: 12,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  imageContainer: {
    height: 140,
    overflow: "hidden",
    position: "relative",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  openBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  openDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.9,
  },
  openBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  info: {
    padding: 12,
  },
  name: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 4,
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  meta: {
    flexDirection: "row",
    gap: 12,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  metaText: {
    fontSize: 12,
  },
});
