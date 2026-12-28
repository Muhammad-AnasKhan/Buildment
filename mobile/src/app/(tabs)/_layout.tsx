import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, font } from "@/components/theme";

type Icon = ComponentProps<typeof Ionicons>["name"];
const icon = (on: Icon, off: Icon) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Ionicons name={focused ? on : off} size={24} color={focused ? color.cobalt : color.muted} />;
  };

// Games get their own tab here once they are ready.
export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.cobalt,
        tabBarInactiveTintColor: color.muted,
        tabBarStyle: { backgroundColor: color.card, borderTopColor: color.line, height: 62 + bottom, paddingTop: 4 },
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 12, lineHeight: 18 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Learn", tabBarIcon: icon("book", "book-outline") }} />
      <Tabs.Screen name="listen" options={{ title: "Listen", tabBarIcon: icon("headset", "headset-outline") }} />
      <Tabs.Screen name="profile" options={{ title: "You", tabBarIcon: icon("person", "person-outline") }} />
    </Tabs>
  );
}
