import { requirePortalRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { PortalShell } from "@/components/portal-shell";
import { applyToCohort } from "./actions";

type TradeRelation = { name: string }[] | null;
type Enrolment = {
  id: string;
  cohort_id: string;
  status: string;
  created_at: string;
  cohorts: { title: string; status: string; starts_at: string | null; trades: { name: string }[] | null }[] | null;
};

function tradeName(value: TradeRelation) {
  return value?.[0]?.name ?? "Trade";
}

type StudentPageProps = { searchParams: Promise<{ application?: string }> };

export default async function StudentPage({ searchParams }: StudentPageProps) {
  const { application: applicationNotice } = await searchParams;
  const user = await requirePortalRole("student");
  const supabase = await createClient();
  const { data: profile, error: profileError } = await supabase
    .from("student_profiles")
    .select("full_name, date_of_birth")
    .eq("user_id", user.id)
    .maybeSingle();
  const { data: enrolmentData, error: enrolmentError } = await supabase
    .from("enrolments")
    .select("id, cohort_id, status, created_at, cohorts(title, status, starts_at, trades(name))")
    .order("created_at", { ascending: false });
  const { data: availableCohortData, error: availableCohortError } = await supabase
    .from("cohorts")
    .select("id, title, trades(name)")
    .eq("status", "enrolling")
    .order("created_at", { ascending: false });

  const enrolments = (enrolmentData ?? []) as unknown as Enrolment[];
  const availableCohorts = (availableCohortData ?? []) as unknown as { id: string; title: string; trades: { name: string }[] | null }[];
  const appliedCohortIds = new Set(enrolments.map((item) => item.cohort_id));
  const openCohorts = availableCohorts.filter((cohort) => !appliedCohortIds.has(cohort.id));
  const hasError = Boolean(profileError || enrolmentError || availableCohortError);
  const applicationMessages: Record<string, string> = {
    submitted: "Your application has been submitted for review.",
    duplicate: "You already have an active application for that cohort.",
    invalid: "Choose a valid cohort and try again.",
    profile: "Your student profile could not be found. Contact your school administrator.",
    unavailable: "That cohort is no longer accepting applications, or your application could not be saved.",
  };

  return (
    <PortalShell area="Student" email={user.email ?? ""} eyebrow="Your training journey" title={profile?.full_name ? `Welcome, ${profile.full_name.split(" ")[0]}.` : "Your training journey"} description="Follow your applications and see the latest information about your vocational training. Your account only displays records connected to your own student profile.">
      {applicationNotice && applicationMessages[applicationNotice] ? (
        <p role="status" className="mb-6 rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink/70">
          {applicationMessages[applicationNotice]}
        </p>
      ) : null}
      {hasError ? <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">Your information could not be fully loaded. Refresh the page or contact your school administrator.</div> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Metric label="Applications" value={enrolments.length} />
            <Metric label="Verified" value={enrolments.filter((item) => item.status === "verified").length} />
            <Metric label="In progress" value={enrolments.filter((item) => ["ready", "scheduled", "in_progress"].includes(item.cohorts?.[0]?.status ?? "")).length} />
          </div>
          <section className="mt-9">
            <p className="eyebrow">Find your next step</p>
            <h2 className="mt-2 text-xl font-semibold">Open training cohorts</h2>
            {openCohorts.length ? (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {openCohorts.map((cohort) => (
                  <article key={cohort.id} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
                    <p className="text-xs font-semibold text-forest">{cohort.trades?.[0]?.name ?? "Vocational training"}</p>
                    <h3 className="mt-2 font-semibold">{cohort.title}</h3>
                    <p className="mt-2 text-xs leading-5 text-ink/50">Applications are open. Your details will be reviewed by the programme team.</p>
                    <form action={applyToCohort} className="mt-5">
                      <input type="hidden" name="cohort_id" value={cohort.id} />
                      <button type="submit" className="rounded-full bg-forest px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#104b3c]">Apply to this cohort</button>
                    </form>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-ink/20 bg-white/60 p-6 text-sm text-ink/55">
                {availableCohorts.length ? "You have already applied to all currently open cohorts." : "There are no open cohorts at the moment. Check back for new training opportunities."}
              </div>
            )}
          </section>
          <section className="mt-9"><p className="eyebrow">Application history</p><h2 className="mt-2 text-xl font-semibold">Your applications</h2>
            {enrolments.length ? <div className="mt-4 overflow-hidden rounded-2xl border border-ink/10 bg-white">
              {enrolments.map((item, index) => <article key={item.id} className={`p-5 ${index ? "border-t border-ink/10" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold text-forest">{item.cohorts?.[0]?.trades ? tradeName(item.cohorts[0].trades) : "Vocational training"}</p><h3 className="mt-1 font-semibold">{item.cohorts?.[0]?.title ?? "Training cohort"}</h3><p className="mt-1 text-xs text-ink/45">Applied {new Date(item.created_at).toLocaleDateString("en-GH", { dateStyle: "medium" })}</p></div><span className="rounded-full bg-paper px-3 py-1 text-[10px] font-bold capitalize">{item.status.replaceAll("_", " ")}</span></div>
                {item.cohorts?.[0]?.starts_at ? <p className="mt-4 text-xs text-ink/55">Planned start: {new Date(item.cohorts[0].starts_at).toLocaleDateString("en-GH", { dateStyle: "medium" })}</p> : null}
              </article>)}
            </div> : <div className="mt-4 rounded-2xl border border-dashed border-ink/20 bg-white/60 p-8 text-center"><h3 className="font-semibold">No applications yet</h3><p className="mt-2 text-sm text-ink/55">When you apply to a training cohort, its progress will appear here.</p></div>}
          </section>
        </>
      )}
    </PortalShell>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft"><p className="text-xs font-semibold text-ink/50">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p></div>;
}
