import Link from "next/link";
import { updatePassword } from "../login/actions";

type Props = { searchParams: Promise<{ error?: string }> };

const messages: Record<string, string> = {
  "weak-password": "Use a password with at least 8 characters.",
  "password-mismatch": "The passwords do not match.",
  "update-failed": "We couldn’t update your password. Request a fresh reset link and try again.",
};

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-6 py-16">
      <section className="w-full max-w-md rounded-3xl bg-white p-8 shadow-sm sm:p-10">
        <Link href="/login" className="text-xs font-semibold text-forest hover:underline">← Back to sign in</Link>
        <p className="mt-10 text-xs font-bold uppercase tracking-[0.18em] text-forest">Account recovery</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">Choose a new password</h1>
        <p className="mt-3 text-sm leading-6 text-ink/55">Create a password of at least 8 characters for your REF account.</p>
        {error && messages[error] ? <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{messages[error]}</p> : null}
        <form action={updatePassword} className="mt-8 space-y-5">
          <label className="block">
            <span className="text-sm font-semibold text-ink">New password</span>
            <input required minLength={8} name="password" type="password" autoComplete="new-password" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/10" />
          </label>
          <label className="block">
            <span className="text-sm font-semibold text-ink">Confirm new password</span>
            <input required minLength={8} name="confirmPassword" type="password" autoComplete="new-password" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/10" />
          </label>
          <button type="submit" className="w-full rounded-full bg-forest px-6 py-4 text-sm font-bold text-white transition hover:bg-[#104b3c]">Update password</button>
        </form>
      </section>
    </main>
  );
}
