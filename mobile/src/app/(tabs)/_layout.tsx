import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/icon";
import { color, font } from "@/components/theme";

const icon = (on: IconName, off: IconName) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Icon name={focused ? on : off} size={24} color={focused ? color.cobalt : color.muted} />;
  };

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
      <Tabs.Screen name="practice" options={{ title: "Practice", tabBarIcon: icon("extension-puzzle", "extension-puzzle-outline") }} />
      <Tabs.Screen name="listen" options={{ title: "Listen", tabBarIcon: icon("headset", "headset-outline") }} />
      <Tabs.Screen name="ranks" options={{ title: "Ranks", tabBarIcon: icon("trophy", "trophy-outline") }} />
      <Tabs.Screen name="profile" options={{ title: "You", tabBarIcon: icon("person", "person-outline") }} />
    </Tabs>
  );
}
