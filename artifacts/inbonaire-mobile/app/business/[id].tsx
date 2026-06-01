import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import React, { useState } from "react";
import {
  FlatList,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FoodItem } from "@/components/FoodItem";
import { SkeletonCard } from "@/components/SkeletonCard";
import { useColors } from "@/hooks/useColors";
import { getBusiness, getMenuItems, type MenuItem } from "@/lib/api";

interface CartItem {
  item: MenuItem;
  quantity: number;
}

export default function BusinessDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [cart, setCart] = useState<Record<number, number>>({});
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : 0;

  const {
    data: business,
    isLoading: bizLoading,
  } = useQuery({
    queryKey: ["business", id],
    queryFn: () => getBusiness(Number(id)),
    enabled: !!id,
  });

  const {
    data: menuItems = [],
    isLoading: menuLoading,
  } = useQuery({
    queryKey: ["menu-items", id],
    queryFn: () => getMenuItems(Number(id)),
    enabled: !!id,
  });

  const categories = Array.from(
    new Set(menuItems.map((m) => m.category ?? "Menu").filter(Boolean))
  );

  const activeCategory = selectedCategory ?? categories[0] ?? null;

  const filteredItems = activeCategory
    ? menuItems.filter((m) => (m.category ?? "Menu") === activeCategory)
    : menuItems;

  const cartTotal = Object.entries(cart).reduce((sum, [itemId, qty]) => {
    const item = menuItems.find((m) => m.id === Number(itemId));
    if (!item) return sum;
    const price = typeof item.price === "string" ? parseFloat(item.price) : item.price;
    return sum + (isNaN(price) ? 0 : price * qty);
  }, 0);

  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0);

  const handleAdd = (item: MenuItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCart((prev) => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }));
  };

  const handleRemove = (item: MenuItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCart((prev) => {
      const next = { ...prev };
      if ((next[item.id] ?? 0) <= 1) {
        delete next[item.id];
      } else {
        next[item.id] = next[item.id] - 1;
      }
      return next;
    });
  };

  const imageUrl = business?.coverImageUrl ?? business?.imageUrl ?? business?.profileImageUrl;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={filteredItems}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomInset + (cartCount > 0 ? 120 : 80) }}
        ListHeaderComponent={
          <View>
            <View style={[styles.hero, { height: 220 }]}>
              {imageUrl ? (
                <Image
                  source={{ uri: imageUrl }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
              ) : (
                <View
                  style={[StyleSheet.absoluteFill, { backgroundColor: colors.muted, alignItems: "center", justifyContent: "center" }]}
                >
                  <Feather name="shopping-bag" size={48} color={colors.mutedForeground} />
                </View>
              )}
              <Pressable
                onPress={() => router.back()}
                style={[
                  styles.backBtn,
                  {
                    top: topInset + 12,
                    backgroundColor: "rgba(0,0,0,0.45)",
                  },
                ]}
              >
                <Feather name="arrow-left" size={22} color="#FFF" />
              </Pressable>
            </View>

            <View style={[styles.infoBlock, { backgroundColor: colors.background }]}>
              {bizLoading ? (
                <View style={{ gap: 8 }}>
                  <SkeletonCard height={22} width="70%" borderRadius={6} />
                  <SkeletonCard height={14} width="100%" borderRadius={4} />
                </View>
              ) : business ? (
                <View style={{ gap: 8 }}>
                  <Text style={[styles.bizName, { color: colors.foreground }]}>{business.name}</Text>
                  {business.category ? (
                    <View style={[styles.categoryTag, { backgroundColor: colors.primary, borderRadius: 20 }]}>
                      <Text style={[styles.categoryTagText, { color: colors.primaryForeground }]}>
                        {business.category}
                      </Text>
                    </View>
                  ) : null}
                  {business.description ? (
                    <Text style={[styles.bizDesc, { color: colors.mutedForeground }]}>
                      {business.description}
                    </Text>
                  ) : null}
                  <View style={styles.metaRow}>
                    {business.rating ? (
                      <View style={styles.metaItem}>
                        <Feather name="star" size={14} color={colors.primary} />
                        <Text style={[styles.metaText, { color: colors.foreground }]}>
                          {Number(business.rating).toFixed(1)}
                        </Text>
                      </View>
                    ) : null}
                    {business.address ? (
                      <View style={styles.metaItem}>
                        <Feather name="map-pin" size={14} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]} numberOfLines={1}>
                          {business.address}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              ) : null}
            </View>

            {categories.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.catScroll}
                style={[styles.catScrollContainer, { borderBottomColor: colors.border }]}
              >
                {categories.map((cat) => (
                  <Pressable
                    key={cat}
                    onPress={() => setSelectedCategory(cat)}
                    style={[
                      styles.catTab,
                      activeCategory === cat
                        ? { borderBottomColor: colors.primary, borderBottomWidth: 2 }
                        : {},
                    ]}
                  >
                    <Text
                      style={[
                        styles.catTabText,
                        {
                          color: activeCategory === cat ? colors.primary : colors.mutedForeground,
                          fontWeight: activeCategory === cat ? "600" : "400",
                        },
                      ]}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            <View style={styles.menuHeader}>
              <Text style={[styles.menuTitle, { color: colors.foreground }]}>Menu</Text>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: 16 }}>
            <FoodItem
              item={item}
              quantity={cart[item.id] ?? 0}
              onAdd={() => handleAdd(item)}
              onRemove={() => handleRemove(item)}
            />
          </View>
        )}
        ListEmptyComponent={
          menuLoading ? (
            <View style={{ paddingHorizontal: 16, gap: 10 }}>
              {[1, 2, 3].map((i) => (
                <SkeletonCard key={i} height={100} borderRadius={colors.radius} />
              ))}
            </View>
          ) : (
            <View style={styles.emptyMenu}>
              <Feather name="clipboard" size={36} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                No menu items available
              </Text>
            </View>
          )
        }
      />

      {cartCount > 0 ? (
        <View
          style={[
            styles.cartBar,
            {
              bottom: bottomInset + 80,
              backgroundColor: colors.primary,
              borderRadius: colors.radius * 2,
              marginHorizontal: 16,
            },
          ]}
        >
          <View style={[styles.cartBadge, { backgroundColor: colors.primaryForeground }]}>
            <Text style={[styles.cartBadgeText, { color: colors.primary }]}>{cartCount}</Text>
          </View>
          <Text style={[styles.cartText, { color: colors.primaryForeground }]}>View Order</Text>
          <Text style={[styles.cartTotal, { color: colors.primaryForeground }]}>
            ${cartTotal.toFixed(2)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  hero: {
    position: "relative",
    overflow: "hidden",
  },
  backBtn: {
    position: "absolute",
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  infoBlock: {
    padding: 20,
    paddingBottom: 16,
  },
  bizName: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  categoryTag: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  categoryTagText: {
    fontSize: 12,
    fontWeight: "600",
  },
  bizDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: "row",
    gap: 16,
    flexWrap: "wrap",
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flex: 1,
  },
  metaText: {
    fontSize: 13,
    flex: 1,
  },
  catScrollContainer: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  catScroll: {
    paddingHorizontal: 16,
    gap: 4,
  },
  catTab: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginRight: 4,
  },
  catTabText: {
    fontSize: 14,
  },
  menuHeader: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  menuTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  emptyMenu: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
  },
  cartBar: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  cartBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  cartBadgeText: {
    fontSize: 13,
    fontWeight: "700",
  },
  cartText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
  },
  cartTotal: {
    fontSize: 16,
    fontWeight: "700",
  },
});
