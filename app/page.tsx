import { AppShell } from "@/components/AppShell";

export default function Page() {
  const name = process.env.INTERVALS_USER_NAME?.trim() || "Local";
  return <AppShell displayName={name} />;
}
