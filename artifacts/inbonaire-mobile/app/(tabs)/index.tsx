import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BusinessCard } from "@/components/BusinessCard";
import { BusinessSkeletonCard } from "@/components/SkeletonCard";
import { useColors } from "@/hooks/useColors";
import { getBusinesses, type Business } from "@/lib/api";

const CATEGORIES = ["All", "Food", "Drinks", "Shopping", "Services", "Events"];

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : 0;

  const {
    data: businesses = [],
    isLoading,
    refetch,
    isError,
  } = useQuery<Business[]>({
    queryKey: ["businesses", selectedCategory, search],
    queryFn: () => getBusinesses({ category: selectedCategory, search }),
    staleTime: 30_000,
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const renderBusiness = ({ item, index }: { item: Business; index: number }) => (
    <View style={[styles.col, { paddingLeft: index % 2 === 1 ? 6 : 0, paddingRight: index % 2 === 0 ? 6 : 0 }]}>
      <BusinessCard
        business={item}
        onPress={() => router.push(`/business/${item.id}`)}
      />
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: topInset + 12,
            backgroundColor: colors.primary,
          },
        ]}
      >
        <View style={styles.titleRow}>
          <Text style={[styles.appName, { color: colors.primaryForeground }]}>inBonaire</Text>
          <Feather name="map-pin" size={20} color={colors.primaryForeground} />
        </View>
        <View
          style={[
            styles.searchBar,
            { backgroundColor: "rgba(255,255,255,0.95)", borderRadius: colors.radius },
          ]}
        >
          <Feather name="search" size={18} color={colors.mutedForeground} />
          <TextInput
            placeholder="Search restaurants, shops..."
            placeholderTextColor={colors.mutedForeground}
            value={search}
            onChangeText={setSearch}
            style={[styles.searchInput, { color: "#0A0A0A" }]}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch("")}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </Pressable>
          ) : null}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categories}
        >
          {CATEGORIES.map((cat) => (
            <Pressable
              key={cat}
              onPress={() => setSelectedCategory(cat)}
              style={[
                styles.categoryPill,
                {
                  backgroundColor:
                    selectedCategory === cat
                      ? colors.primaryForeground
                      : "rgba(255,255,255,0.25)",
                  borderRadius: 20,
                },
              ]}
            >
              <Text
                style={[
                  styles.categoryText,
                  {
                    color:
                      selectedCategory === cat
                        ? colors.primary
                        : colors.primaryForeground,
                    fontWeight: "600",
                  },
                ]}
              >
                {cat}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {isLoading ? (
        <FlatList
          data={[1, 2, 3, 4]}
          numColumns={2}
          keyExtractor={(item) => String(item)}
          contentContainerStyle={[styles.list, { paddingBottom: bottomInset + 100 }]}
          renderItem={({ index }) => (
            <View style={[styles.col, { paddingLeft: index % 2 === 1 ? 6 : 0, paddingRight: index % 2 === 0 ? 6 : 0 }]}>
              <BusinessSkeletonCard />
            </View>
          )}
        />
      ) : isError ? (
        <View style={styles.centered}>
          <Feather name="wifi-off" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            Couldn't load businesses
          </Text>
          <Pressable
            onPress={() => refetch()}
            style={[styles.retryBtn, { backgroundColor: colors.primary, borderRadius: colors.radius }]}
          >
            <Text style={[styles.retryText, { color: colors.primaryForeground }]}>Retry</Text>
          </Pressable>
        </View>
      ) : businesses.length === 0 ? (
        <View style={styles.centered}>
          <Feather name="search" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No businesses found</Text>
          <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
            Try a different category or search term
          </Text>
        </View>
      ) : (
        <FlatList
          data={businesses}
          numColumns={2}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[styles.list, { paddingBottom: bottomInset + 100 }]}
          renderItem={renderBusiness}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          showsVerticalScrollIndicator={false}
          scrollEnabled={!!businesses.length}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingBottom: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  appName: {
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    padding: 0,
  },
  categories: {
    gap: 8,
    paddingRight: 4,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  categoryText: {
    fontSize: 13,
  },
  list: {
    padding: 12,
    paddingTop: 16,
  },
  col: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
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
  retryBtn: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    marginTop: 4,
  },
  retryText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
