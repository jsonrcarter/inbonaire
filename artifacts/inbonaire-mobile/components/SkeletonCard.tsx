import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useColors } from "@/hooks/useColors";

interface SkeletonCardProps {
  height?: number;
  width?: string | number;
  borderRadius?: number;
  style?: object;
}

export function SkeletonCard({ height = 180, width = "100%", borderRadius, style }: SkeletonCardProps) {
  const colors = useColors();
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 1200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    animation.start();
    return () => animation.stop();
  }, [shimmer]);

  const translateX = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [-300, 300],
  });

  const outerBg = colors.muted;
  const shimmerColor = colors.card;

  return (
    <View
      style={[
        styles.skeleton,
        {
          height,
          width: width as any,
          borderRadius: borderRadius ?? colors.radius,
          backgroundColor: outerBg,
          overflow: "hidden",
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [{ translateX }],
            backgroundColor: shimmerColor,
            opacity: 0.5,
            width: 80,
            left: 0,
          },
        ]}
      />
    </View>
  );
}

export function BusinessSkeletonCard() {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderRadius: colors.radius, borderColor: colors.border }]}>
      <SkeletonCard height={140} borderRadius={0} />
      <View style={styles.infoSkeleton}>
        <SkeletonCard height={16} width="70%" borderRadius={4} />
        <SkeletonCard height={12} width="100%" borderRadius={4} />
        <SkeletonCard height={12} width="50%" borderRadius={4} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {},
  card: {
    flex: 1,
    overflow: "hidden",
    marginBottom: 12,
    borderWidth: 1,
  },
  infoSkeleton: {
    padding: 12,
    gap: 8,
  },
});
