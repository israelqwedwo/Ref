import Link from "next/link";
import { signIn } from "./actions";

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

const errorMessages: Record<string, string> = {
  "missing-fields": "Enter both your email address and password.",
  "invalid-credentials": "Those details could not be verified. Check them and try again.",
  "auth-callback": "This sign-in link could not be completed. Request a fresh invitation and open the new link.",
  "password-updated": "Your password has been updated. Sign in with your new password.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;

  return (
    <main className="grid min-h-screen bg-paper lg:grid-cols-[1fr_0.9fr]">
      <section className="flex flex-col justify-between bg-forest p-8 text-white sm:p-12 lg:p-16">
        <Link href="/" className="flex items-center gap-3 text-sm font-extrabold tracking-wide">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10">ST</span>
          SKILLS FOR TOMORROW
        </Link>
        <div className="my-16 max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b9e4c8]">
            Your programme workspace
          </p>
          <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-[-0.045em] sm:text-5xl">
            Good work starts with the right tools and the right people.
          </h1>
          <p className="mt-6 max-w-md text-sm leading-7 text-white/65">
            Sign in to manage programme activity, follow school cohorts, or keep track of your training journey.
          </p>
        </div>
        <p className="text-xs text-white/40">A secure space for organisation teams, schools, and students.</p>
      </section>

      <section className="flex items-center justify-center px-6 py-16 sm:px-12">
        <div className="w-full max-w-md">
          <Link href="/" className="text-xs font-semibold text-forest hover:underline">← Back to website</Link>
          <p className="mt-12 text-xs font-bold uppercase tracking-[0.18em] text-forest">Welcome back</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink">Sign in to continue</h2>
          <p className="mt-3 text-sm leading-6 text-ink/55">
            Use the email address and password assigned to your account.
          </p>

          {error && errorMessages[error] ? (
            <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMessages[error]}
            </p>
          ) : null}

          <form action={signIn} className="mt-8 space-y-5">
            <label className="block">
              <span className="text-sm font-semibold text-ink">Email address</span>
              <input
                required
                name="email"
                type="email"
                autoComplete="email"
                className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3.5 text-sm outline-none transition placeholder:text-ink/35 focus:border-forest focus:ring-2 focus:ring-forest/10"
                placeholder="you@example.com"
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-ink">Password</span>
              <input
                required
                name="password"
                type="password"
                autoComplete="current-password"
                className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3.5 text-sm outline-none transition placeholder:text-ink/35 focus:border-forest focus:ring-2 focus:ring-forest/10"
                placeholder="Enter your password"
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-full bg-forest px-6 py-4 text-sm font-bold text-white transition hover:bg-[#104b3c] focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2"
            >
              Sign in securely <span aria-hidden="true">↗</span>
            </button>
          </form>

          <div className="mt-4 text-right">
            <Link href="/forgot-password" className="text-sm font-semibold text-forest hover:underline">
              Forgot password?
            </Link>
          </div>

          <p className="mt-7 text-xs leading-6 text-ink/45">
            Accounts are currently created by the programme team. If you need access, contact your programme administrator.
          </p>
        </div>
      </section>
    </main>
  );
}
