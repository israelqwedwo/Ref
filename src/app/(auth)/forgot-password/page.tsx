import Link from "next/link";
import { requestPasswordReset } from "../login/actions";

type Props = { searchParams: Promise<{ error?: string; sent?: string }> };

export default async function ForgotPasswordPage({ searchParams }: Props) {
  const { error, sent } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-6 py-16">
      <section className="w-full max-w-md rounded-3xl bg-white p-8 shadow-sm sm:p-10">
        <Link href="/login" className="text-xs font-semibold text-forest hover:underline">← Back to sign in</Link>
        <p className="mt-10 text-xs font-bold uppercase tracking-[0.18em] text-forest">Account recovery</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">Reset your password</h1>
        <p className="mt-3 text-sm leading-6 text-ink/55">Enter the email address linked to your REF account. We’ll send you a secure password-reset link.</p>
        {sent ? <p role="status" className="mt-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">If an account exists for that email, a password-reset message has been sent. Check your inbox and spam folder.</p> : null}
        {error ? <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error === "missing-email" ? "Enter your email address." : "We couldn’t send the reset email. Please try again."}</p> : null}
        <form action={requestPasswordReset} className="mt-8 space-y-5">
          <label className="block">
            <span className="text-sm font-semibold text-ink">Email address</span>
            <input required name="email" type="email" autoComplete="email" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/10" placeholder="you@example.com" />
          </label>
          <button type="submit" className="w-full rounded-full bg-forest px-6 py-4 text-sm font-bold text-white transition hover:bg-[#104b3c]">Send reset link</button>
        </form>
      </section>
    </main>
  );
}
