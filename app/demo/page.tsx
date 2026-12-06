import { redirect } from "next/navigation";

/** Short link to share: one click into a fresh demo dealer account. */
export default function DemoPage() {
  redirect("/login?demo=1");
}
