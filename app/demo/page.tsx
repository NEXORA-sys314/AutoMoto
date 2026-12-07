import { redirect } from "next/navigation";

/** Short link to share: logs into a fresh demo dealer account and opens the deal hunt (the first screen after sign-in). */
export default function DemoPage() {
  redirect("/login?demo=1&next=/dealer");
}
