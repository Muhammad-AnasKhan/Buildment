import { router } from "expo-router";
import { Screen } from "@/components/screen";
import { Button, Empty } from "@/components/ui";

export default function NotFoundScreen() {
  return (
    <Screen>
      <Empty title="This page is not in the app" mood="sleep" action={<Button label="Go to my courses" onPress={() => router.replace("/")} />} />
    </Screen>
  );
}
