import { Moon } from "lucide-react";
import { SignInWithFreebuff } from "@freebuff/auth/react";

export function SignInScreen() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <section className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-[#2a2160] to-[#5b4bd6] shadow-sm ring-1 ring-white/10">
          <Moon className="size-6 text-[#f6f1e4]" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">Intervals</h1>
        <p className="mt-1 text-sm text-muted-foreground">polyphasic sleep tracker</p>
        <p className="mt-4 text-sm text-muted-foreground">
          Sign in to keep your sleep logs, schedule and verdict private to your account.
        </p>
        <div className="mt-6">
          <SignInWithFreebuff
            returnTo="/"
            className="inline-flex w-full items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Sign in with Freebuff
          </SignInWithFreebuff>
        </div>
      </section>
    </main>
  );
}
