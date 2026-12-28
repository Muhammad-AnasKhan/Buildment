import { SavedCourses } from "@/components/saved-courses";
import { Screen } from "@/components/screen";
import { Empty, T } from "@/components/ui";
import { useDownloads } from "@/state/downloads";

export default function DownloadsScreen() {
  const { ready, courses } = useDownloads();
  if (!ready) return <Screen>{<Empty title="Looking on your phone" busy />}</Screen>;
  if (Object.keys(courses).length === 0) {
    return (
      <Screen>
        <Empty title="No downloads yet" text="Open a course and tap Download. You can then read and listen to it without internet." mood="wave" />
      </Screen>
    );
  }
  return (
    <Screen>
      <SavedCourses />
      <T tone="small">Open a course to delete it from this phone. Signing out deletes all of them.</T>
    </Screen>
  );
}
