import type { ReactNode } from "react";
import Link from "next/link";
import { signOut } from "@/app/(auth)/login/actions";

type PortalShellProps = {
  area: "Organisation" | "School" | "Student";
  email: string;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
};

export function PortalShell({
  area,
  email,
  eyebrow,
  title,
  description,
  children,
}: PortalShellProps) {
  return (
    <main className="min-h-screen bg-paper">
      <header className="sticky top-0 z-20 border-b border-ink/10 bg-white/95 backdrop-blur">
        <div className="container-shell flex min-h-[76px] items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label="Go to public website">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest text-sm font-black text-white">ST</span>
            <span>
              <span className="block text-sm font-bold tracking-tight">Skills for Tomorrow</span>
              <span className="block text-[11px] text-ink/50">{area} workspace</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden max-w-[220px] truncate text-xs text-ink/55 sm:block">{email}</span>
            <form action={signOut}>
              <button className="rounded-full border border-ink/15 px-4 py-2 text-xs font-semibold transition hover:border-forest hover:text-forest" type="submit">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <section className="container-shell py-10 sm:py-14">
        <p className="eyebrow">{eyebrow}</p>
        <div className="mt-4 max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-3 text-sm leading-7 text-ink/60">{description}</p>
        </div>
        <div className="mt-9">{children}</div>
      </section>
      <footer className="border-t border-ink/10 py-6">
        <div className="container-shell flex flex-wrap items-center justify-between gap-3 text-xs text-ink/45">
          <span>Skills for Tomorrow · Secure programme workspace</span>
          <Link href="/" className="font-semibold text-forest hover:underline">Public website</Link>
        </div>
      </footer>
    </main>
  );
}
