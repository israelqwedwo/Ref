import Link from "next/link";
import { signOut } from "@/app/(auth)/login/actions";

export default function AccessPendingPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-paper px-6 py-16">
      <section className="w-full max-w-lg rounded-3xl border border-ink/10 bg-white p-8 shadow-soft sm:p-10">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-mint text-lg font-black text-forest">ST</span>
        <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-forest">Account access</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Your workspace is not assigned yet.</h1>
        <p className="mt-4 text-sm leading-7 text-ink/60">
          Your account is signed in, but it is not linked to an organisation, school, or student profile. Please contact the programme team to confirm your access.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="rounded-full border border-ink/15 px-5 py-3 text-sm font-bold hover:border-forest hover:text-forest">Return to website</Link>
          <form action={signOut}>
            <button className="rounded-full bg-forest px-5 py-3 text-sm font-bold text-white hover:bg-[#104b3c]" type="submit">Sign out</button>
          </form>
        </div>
      </section>
    </main>
  );
}
