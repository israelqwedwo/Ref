import { requirePortalRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { PortalShell } from "@/components/portal-shell";

type StudentProfile = { full_name: string; date_of_birth: string | null };
type Enrolment = {
  id: string;
  status: string;
  created_at: string;
  cohorts: { title: string; status: string; starts_at: string | null; trades: { name: string } | { name: string }[] | null } | null;
};

function tradeName(value: Enrolment["cohorts"] extends infer C ? C extends { trades: infer T } ? T : never : never) {
  if (Array.isArray(value)) return value[0]?.name ?? "Trade";
  return value?.name ?? "Trade";
}

export default async function StudentPage() {
  const user = await requirePortalRole("student");
  const supabase = await createClient();
  const { data: profile, error: profileError } = await supabase
    .from("student_profiles")
    .select("full_name, date_of_birth")
    .eq("user_id", user.id)
    .maybeSingle();
  const { data: enrolmentData, error: enrolmentError } = await supabase
    .from("enrolments")
    .select("id, status, created_at, cohorts(title, status, starts_at, trades(name))")
    .order("created_at", { ascending: false });

  const enrolments = (enrolmentData ?? []) as Enrolment[];
  const hasError = Boolean(profileError || enrolmentError);

  return (
    <PortalShell area="Student" email={user.email ?? ""} eyebrow="Your training journey" title={profile?.full_name ? `Welcome, ${profile.full_name.split(" ")[0]}.` : "Your training journey"} description="Follow your applications and see the latest information about your vocational training. Your account only displays records connected to your own student profile.">
      {hasError ? <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">Your information could not be fully loaded. Refresh the page or contact your school administrator.</div> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Metric label="Applications" value={enrolments.length} />
            <Metric label="Verified" value={enrolments.filter((item) => item.status === "verified").length} />
            <Metric label="In progress" value={enrolments.filter((item) => ["ready", "scheduled", "in_progress"].includes(item.cohorts?.status ?? "")).length} />
          </div>
          <section className="mt-9"><p className="eyebrow">Application history</p><h2 className="mt-2 text-xl font-semibold">Your applications</h2>
            {enrolments.length ? <div className="mt-4 overflow-hidden rounded-2xl border border-ink/10 bg-white">
              {enrolments.map((item, index) => <article key={item.id} className={`p-5 ${index ? "border-t border-ink/10" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold text-forest">{item.cohorts?.trades ? tradeName(item.cohorts.trades) : "Vocational training"}</p><h3 className="mt-1 font-semibold">{item.cohorts?.title ?? "Training cohort"}</h3><p className="mt-1 text-xs text-ink/45">Applied {new Date(item.created_at).toLocaleDateString("en-GH", { dateStyle: "medium" })}</p></div><span className="rounded-full bg-paper px-3 py-1 text-[10px] font-bold capitalize">{item.status.replaceAll("_", " ")}</span></div>
                {item.cohorts?.starts_at ? <p className="mt-4 text-xs text-ink/55">Planned start: {new Date(item.cohorts.starts_at).toLocaleDateString("en-GH", { dateStyle: "medium" })}</p> : null}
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
