import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";
import type { MenuItem } from "@/lib/api";

interface FoodItemProps {
  item: MenuItem;
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
}

export function FoodItem({ item, quantity, onAdd, onRemove }: FoodItemProps) {
  const colors = useColors();

  const handleAdd = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onAdd();
  };

  const handleRemove = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onRemove();
  };

  const price = typeof item.price === "string" ? parseFloat(item.price) : item.price;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.card,
          borderRadius: colors.radius,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.left}>
        <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={2}>
          {item.name}
        </Text>
        {item.description ? (
          <Text style={[styles.desc, { color: colors.mutedForeground }]} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
        <View style={styles.priceRow}>
          <Text style={[styles.price, { color: colors.primary }]}>
            ${isNaN(price) ? item.price : price.toFixed(2)}
          </Text>
          {item.dietaryTags && item.dietaryTags.length > 0 ? (
            <View style={styles.tags}>
              {item.dietaryTags.slice(0, 2).map((tag) => (
                <View key={tag} style={[styles.tag, { backgroundColor: colors.muted }]}>
                  <Text style={[styles.tagText, { color: colors.mutedForeground }]}>
                    {tag.replace(/_/g, " ").toLowerCase()}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.right}>
        {item.imageUrl ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={[styles.image, { borderRadius: colors.radius / 2 }]}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: colors.muted, borderRadius: colors.radius / 2 }]}>
            <Feather name="package" size={20} color={colors.mutedForeground} />
          </View>
        )}
        <View style={[styles.counter, { borderColor: colors.border }]}>
          {quantity > 0 ? (
            <Pressable
              onPress={handleRemove}
              style={[styles.counterBtn, { backgroundColor: colors.muted }]}
            >
              <Feather name="minus" size={14} color={colors.foreground} />
            </Pressable>
          ) : null}
          {quantity > 0 ? (
            <Text style={[styles.qty, { color: colors.foreground }]}>{quantity}</Text>
          ) : null}
          <Pressable
            onPress={handleAdd}
            style={[styles.counterBtn, { backgroundColor: colors.primary }]}
            disabled={item.isAvailable === false}
          >
            <Feather name="plus" size={14} color={colors.primaryForeground} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    gap: 12,
  },
  left: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 20,
  },
  desc: {
    fontSize: 13,
    lineHeight: 18,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  price: {
    fontSize: 16,
    fontWeight: "700",
  },
  tags: {
    flexDirection: "row",
    gap: 4,
  },
  tag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tagText: {
    fontSize: 10,
  },
  right: {
    alignItems: "center",
    gap: 8,
  },
  image: {
    width: 80,
    height: 80,
  },
  imagePlaceholder: {
    width: 80,
    height: 80,
    alignItems: "center",
    justifyContent: "center",
  },
  counter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  counterBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  qty: {
    fontSize: 14,
    fontWeight: "600",
    minWidth: 16,
    textAlign: "center",
  },
});
