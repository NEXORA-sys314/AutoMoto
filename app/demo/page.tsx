import { redirect } from "next/navigation";

/** Short link to share: logs into a fresh demo dealer account and opens the homepage. */
export default function DemoPage() {
  redirect("/login?demo=1&next=/");
}
