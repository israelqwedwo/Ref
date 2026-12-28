import { requirePortalRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { PortalShell } from "@/components/portal-shell";

type SchoolRow = {
  id: string;
  name: string;
  region: string | null;
  district: string | null;
  application_status: string;
};

type CohortRow = {
  id: string;
  school_id: string;
  title: string;
  status: string;
  target_size: number;
  starts_at: string | null;
  trades: { name: string } | { name: string }[] | null;
};

function relationName(value: CohortRow["trades"]) {
  if (Array.isArray(value)) return value[0]?.name ?? "Trade not set";
  return value?.name ?? "Trade not set";
}

function label(value: string) {
  return value.replaceAll("_", " ");
}

export default async function OrganisationPage() {
  const user = await requirePortalRole("organisation");
  const supabase = await createClient();

  const { data: memberships, error: membershipError } = await supabase
    .from("organisation_memberships")
    .select("organisation_id, role")
    .eq("user_id", user.id);

  const organisationIds = (memberships ?? []).map((item) => item.organisation_id);
  const { data: schoolData, error: schoolError } = organisationIds.length
    ? await supabase
        .from("schools")
        .select("id, name, region, district, application_status")
        .in("organisation_id", organisationIds)
        .order("name")
    : { data: [], error: null };

  const schools = (schoolData ?? []) as SchoolRow[];
  const schoolIds = schools.map((school) => school.id);
  const { data: cohortData, error: cohortError } = schoolIds.length
    ? await supabase
        .from("cohorts")
        .select("id, school_id, title, status, target_size, starts_at, trades(name)")
        .in("school_id", schoolIds)
        .order("created_at", { ascending: false })
    : { data: [], error: null };

  const cohorts = (cohortData ?? []) as CohortRow[];
  const { data: organisation } = organisationIds.length
    ? await supabase
        .from("organisations")
        .select("name")
        .eq("id", organisationIds[0])
        .maybeSingle()
    : { data: null };
  const hasError = Boolean(membershipError || schoolError || cohortError);
  const organisationName = organisation?.name ?? "Programme overview";

  return (
    <PortalShell
      area="Organisation"
      email={user.email ?? ""}
      eyebrow="Programme administration"
      title={organisationName || "Your programme, in one place."}
      description="A live overview of the schools and training cohorts connected to your organisation. Student identities and guardian details are not displayed in this overview."
    >
      {hasError ? (
        <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
          Some workspace information could not be loaded. Refresh the page or contact your platform administrator if the issue continues.
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Metric label="Schools" value={schools.length} detail="Within your organisation" />
            <Metric label="Cohorts" value={cohorts.length} detail="Across your schools" />
            <Metric label="Ready or scheduled" value={cohorts.filter((cohort) => ["ready", "scheduled", "in_progress"].includes(cohort.status)).length} detail="Cohorts moving into delivery" />
          </div>
          <section className="mt-9">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><p className="eyebrow">Programme network</p><h2 className="mt-2 text-xl font-semibold">Participating schools</h2></div>
              <p className="text-xs text-ink/45">Showing {schools.length} {schools.length === 1 ? "school" : "schools"}</p>
            </div>
            {schools.length ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {schools.map((school) => {
                  const schoolCohorts = cohorts.filter((cohort) => cohort.school_id === school.id);
                  return (
                    <article key={school.id} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
                      <div className="flex items-start justify-between gap-3">
                        <div><h3 className="font-semibold">{school.name}</h3><p className="mt-1 text-xs text-ink/50">{[school.district, school.region].filter(Boolean).join(", ") || "Location not added"}</p></div>
                        <span className="rounded-full bg-mint px-3 py-1 text-[10px] font-bold capitalize text-forest">{label(school.application_status)}</span>
                      </div>
                      <div className="mt-5 flex items-center justify-between border-t border-ink/10 pt-4 text-xs">
                        <span className="text-ink/55">{schoolCohorts.length} {schoolCohorts.length === 1 ? "cohort" : "cohorts"}</span>
                        <span className="font-semibold text-forest">{schoolCohorts.filter((cohort) => ["ready", "scheduled", "in_progress"].includes(cohort.status)).length} progressing</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : <EmptyState title="No schools have been added yet" text="Approved school records will appear here when they are provisioned for your organisation." />}
          </section>
          <section className="mt-10">
            <p className="eyebrow">Training delivery</p><h2 className="mt-2 text-xl font-semibold">Cohort overview</h2>
            {cohorts.length ? (
              <div className="mt-4 overflow-hidden rounded-2xl border border-ink/10 bg-white">
                {cohorts.map((cohort, index) => (
                  <div key={cohort.id} className={`flex flex-wrap items-center justify-between gap-3 p-5 ${index ? "border-t border-ink/10" : ""}`}>
                    <div><p className="font-semibold">{cohort.title}</p><p className="mt-1 text-xs text-ink/50">{relationName(cohort.trades)} · {schools.find((school) => school.id === cohort.school_id)?.name ?? "School"}</p></div>
                    <div className="text-right"><span className="rounded-full bg-paper px-3 py-1 text-[10px] font-bold capitalize">{label(cohort.status)}</span><p className="mt-2 text-xs text-ink/50">Target: {cohort.target_size}</p></div>
                  </div>
                ))}
              </div>
            ) : <EmptyState title="No cohorts yet" text="Cohorts will appear here after they are created for participating schools." />}
          </section>
        </>
      )}
    </PortalShell>
  );
}

function Metric({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft"><p className="text-xs font-semibold text-ink/50">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p><p className="mt-1 text-xs text-ink/45">{detail}</p></div>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="mt-4 rounded-2xl border border-dashed border-ink/20 bg-white/60 p-8 text-center"><h3 className="font-semibold">{title}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink/55">{text}</p></div>;
}
