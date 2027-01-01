import { Tabs } from "expo-router";
import { useEffect, useRef } from "react";
import { Animated, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/icon";
import { useStill } from "@/components/motion";
import { color, font } from "@/components/theme";
import { T } from "@/components/ui";
import { feel } from "@/state/feel";

const icon = (on: IconName, off: IconName) =>
  function TabIcon({ focused }: { focused: boolean }) {
    const size = useRef(new Animated.Value(1)).current;
    const still = useStill();
    useEffect(() => {
      if (!focused || still) return;
      size.setValue(0.8);
      Animated.spring(size, { toValue: 1, useNativeDriver: true, speed: 24, bounciness: 14 }).start();
    }, [focused, still, size]);
    return (
      <Animated.View style={{ transform: [{ scale: size }] }}>
        <Icon name={focused ? on : off} size={24} color={focused ? color.cobalt : color.muted} />
      </Animated.View>
    );
  };

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenListeners={{ tabPress: () => feel.tick() }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.cobalt,
        tabBarInactiveTintColor: color.muted,
        tabBarStyle: { backgroundColor: color.card, borderTopColor: color.line, height: 62 + bottom, paddingTop: 4 },
        // Five names share one line, so they only grow as far as they fit.
        tabBarLabel: ({ color: tint, children }) => (
          <T numberOfLines={1} maxFontSizeMultiplier={1.25} style={[styles.label, { color: tint }]}>
            {children}
          </T>
        ),
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Learn", tabBarIcon: icon("book", "book-outline") }} />
      <Tabs.Screen name="practice" options={{ title: "Practice", tabBarIcon: icon("extension-puzzle", "extension-puzzle-outline") }} />
      <Tabs.Screen name="listen" options={{ title: "Listen", tabBarIcon: icon("headset", "headset-outline") }} />
      <Tabs.Screen name="ranks" options={{ title: "Ranks", tabBarIcon: icon("trophy", "trophy-outline") }} />
      <Tabs.Screen name="profile" options={{ title: "You", tabBarIcon: icon("person", "person-outline") }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({ label: { fontFamily: font.medium, fontSize: 12, lineHeight: 18 } });
