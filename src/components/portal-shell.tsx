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

const organisationLinks = [
  { href: "/organisation#overview", label: "Overview" },
  { href: "/organisation#schools", label: "Schools" },
  { href: "/organisation#school-applications", label: "School applications" },
  { href: "/organisation#school-access", label: "School access" },
  { href: "/organisation#setup", label: "Cohort setup" },
  { href: "/organisation#applications", label: "Applications" },
  { href: "/organisation#delivery", label: "Delivery" },
];

const portalLinks = {
  School: [
    { href: "/school", label: "Overview" },
  ],
  Student: [
    { href: "/student", label: "My training" },
  ],
};

export function PortalShell({
  area,
  email,
  eyebrow,
  title,
  description,
  children,
}: PortalShellProps) {
  const links = area === "Organisation" ? organisationLinks : portalLinks[area];

  return (
    <main className="min-h-screen bg-paper">
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-white/95 backdrop-blur">
        <div className="container-shell flex min-h-[68px] items-center justify-between gap-3">
          <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="REF public website">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest text-base font-black text-white">R</span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold tracking-tight">REF</span>
              <span className="block text-[11px] text-ink/50">{area} workspace</span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden max-w-[220px] truncate text-xs text-ink/55 md:block">{email}</span>
            <form action={signOut}>
              <button className="rounded-full border border-ink/15 px-4 py-2 text-xs font-semibold transition hover:border-forest hover:text-forest" type="submit">
                Sign out
              </button>
            </form>
          </div>
        </div>
        <nav aria-label="Workspace navigation" className="border-t border-ink/5">
          <div className="container-shell flex gap-1 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="shrink-0 rounded-full px-3 py-2 text-xs font-semibold text-ink/60 transition hover:bg-mint hover:text-forest focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </nav>
      </header>
      <section className="container-shell py-8 sm:py-12">
        <p className="eyebrow">{eyebrow}</p>
        <div className="mt-3 max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-3 text-sm leading-7 text-ink/60">{description}</p>
        </div>
        <div className="mt-7 sm:mt-9">{children}</div>
      </section>
      <footer className="border-t border-ink/10 py-6">
        <div className="container-shell flex flex-wrap items-center justify-between gap-3 text-xs text-ink/45">
          <span>REF · Secure programme workspace</span>
          <Link href="/" className="font-semibold text-forest hover:underline">Public website</Link>
        </div>
      </footer>
    </main>
  );
}
