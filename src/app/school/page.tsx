import { requirePortalRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { PortalShell } from "@/components/portal-shell";

type SchoolRecord = { id: string; name: string; region: string | null; district: string | null };
type CohortRecord = {
  id: string;
  title: string;
  status: string;
  target_size: number;
  starts_at: string | null;
  shortfall_flag: boolean;
  trades: { name: string } | { name: string }[] | null;
};

function tradeName(value: CohortRecord["trades"]) {
  return Array.isArray(value) ? value[0]?.name ?? "Trade not set" : value?.name ?? "Trade not set";
}

export default async function SchoolPage() {
  const user = await requirePortalRole("school");
  const supabase = await createClient();
  const { data: memberships, error: membershipError } = await supabase
    .from("school_memberships")
    .select("school_id, role, schools(id, name, region, district)")
    .eq("user_id", user.id);

  const schoolIds = (memberships ?? []).map((membership) => membership.school_id);
  const { data: cohortData, error: cohortError } = schoolIds.length
    ? await supabase.from("cohorts").select("id, title, status, target_size, starts_at, shortfall_flag, school_id, trades(name)").in("school_id", schoolIds).order("created_at", { ascending: false })
    : { data: [], error: null };

  const cohorts = (cohortData ?? []) as (CohortRecord & { school_id: string })[];
  const schools = (memberships ?? []).flatMap((membership) => {
    const value = membership.schools as SchoolRecord | SchoolRecord[] | null;
    return Array.isArray(value) ? value : value ? [value] : [];
  });
  const hasError = Boolean(membershipError || cohortError);

  return (
    <PortalShell area="School" email={user.email ?? ""} eyebrow="School management" title={schools.length === 1 ? schools[0].name : "Your schools and cohorts"} description="See the training cohorts linked to your school, their status, target size and planned start dates. Student personal information is kept out of this overview.">
      {hasError ? <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">Some school information could not be loaded. Refresh the page or contact your programme administrator.</div> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Metric label="Schools" value={schools.length} />
            <Metric label="Your cohorts" value={cohorts.length} />
            <Metric label="In delivery" value={cohorts.filter((cohort) => ["scheduled", "in_progress"].includes(cohort.status)).length} />
          </div>
          <section className="mt-9"><p className="eyebrow">Your programme</p><h2 className="mt-2 text-xl font-semibold">Training cohorts</h2>
            {cohorts.length ? <div className="mt-4 grid gap-4 md:grid-cols-2">
              {cohorts.map((cohort) => <article key={cohort.id} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold text-forest">{tradeName(cohort.trades)}</p><h3 className="mt-2 font-semibold">{cohort.title}</h3></div><span className="rounded-full bg-paper px-3 py-1 text-[10px] font-bold capitalize">{cohort.status.replaceAll("_", " ")}</span></div>
                <div className="mt-6 grid grid-cols-2 gap-3 border-t border-ink/10 pt-4"><div><p className="text-[10px] uppercase tracking-wider text-ink/45">Cohort target</p><p className="mt-1 text-lg font-semibold">{cohort.target_size}</p></div><div><p className="text-[10px] uppercase tracking-wider text-ink/45">Start date</p><p className="mt-1 text-sm font-semibold">{cohort.starts_at ? new Date(cohort.starts_at).toLocaleDateString("en-GH", { dateStyle: "medium" }) : "Not scheduled"}</p></div></div>
                {cohort.shortfall_flag ? <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">Enrolment is below the verified target. Please contact your programme administrator.</p> : null}
              </article>)}
            </div> : <EmptyState title="No cohorts linked yet" text="When your programme administrator creates cohorts for your school, they will appear here." />}
          </section>
        </>
      )}
    </PortalShell>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft"><p className="text-xs font-semibold text-ink/50">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p></div>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="mt-4 rounded-2xl border border-dashed border-ink/20 bg-white/60 p-8 text-center"><h3 className="font-semibold">{title}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink/55">{text}</p></div>;
}
