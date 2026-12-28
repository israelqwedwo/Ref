import { signOut } from "@/app/(auth)/login/actions";
import { requirePortalRole } from "@/lib/auth/access";

export default async function StudentPage() {
  const user = await requirePortalRole("student");

  return (
    <main className="min-h-screen bg-paper">
      <header className="border-b border-ink/10 bg-white"><div className="container-shell flex min-h-20 items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-forest">Student workspace</p><p className="mt-1 text-sm text-ink/55">{user.email}</p></div><form action={signOut}><button className="rounded-full border border-ink/15 px-4 py-2 text-sm font-semibold" type="submit">Sign out</button></form></div></header>
      <section className="container-shell py-16"><p className="eyebrow">Your training journey</p><h1 className="mt-4 text-4xl font-semibold tracking-tight">Keep your next step in sight.</h1><p className="mt-4 max-w-2xl text-sm leading-7 text-ink/60">Your student account is connected. Applications, verification status, cohort schedules, attendance, and achievements will be added to this space.</p><div className="mt-10 grid gap-4 sm:grid-cols-3">{["My applications", "My training schedule", "My progress"].map((item) => <div key={item} className="rounded-2xl border border-ink/10 bg-white p-6"><p className="text-sm font-semibold">{item}</p><p className="mt-2 text-xs leading-5 text-ink/50">Workspace module is being built.</p></div>)}</div></section>
    </main>
  );
}
