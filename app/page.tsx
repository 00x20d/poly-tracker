import { AppShell } from "@/components/AppShell";
import { SignInScreen } from "@/components/SignInScreen";
import { getFreebuff, isHosted } from "@/lib/freebuff";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (!isHosted()) {
    const name = process.env.INTERVALS_USER_NAME?.trim() || "Local";
    return <AppShell displayName={name} />;
  }
  const user = await getFreebuff().getUser();
  if (!user) return <SignInScreen />;
  return <AppShell displayName={user.name ?? user.email ?? "Freebuff user"} hosted />;
}
