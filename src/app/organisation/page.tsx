import { signOut } from "@/app/(auth)/login/actions";
import { requirePortalRole } from "@/lib/auth/access";

export default async function OrganisationPage() {
  const user = await requirePortalRole("organisation");

  return (
    <main className="min-h-screen bg-paper">
      <header className="border-b border-ink/10 bg-white">
        <div className="container-shell flex min-h-20 items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest">Organisation workspace</p>
            <p className="mt-1 text-sm text-ink/55">{user.email}</p>
          </div>
          <form action={signOut}><button className="rounded-full border border-ink/15 px-4 py-2 text-sm font-semibold" type="submit">Sign out</button></form>
        </div>
      </header>
      <section className="container-shell py-16">
        <p className="eyebrow">Programme administration</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight">Your programme, in one place.</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-ink/60">This secure workspace is connected to your organisation account. School approvals, cohort management, student verification, and programme operations will be introduced here in controlled increments.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {["School applications", "Cohort management", "Student verification"].map((item) => <div key={item} className="rounded-2xl border border-ink/10 bg-white p-6"><p className="text-sm font-semibold">{item}</p><p className="mt-2 text-xs leading-5 text-ink/50">Workspace module is being built.</p></div>)}
        </div>
      </section>
    </main>
  );
}
