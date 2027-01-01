import { redirect } from "next/navigation";

// Visual labs are a tab of /labs. Old links land on it.
export default function VisualLabsPage() {
  redirect("/labs?kind=visual");
}
