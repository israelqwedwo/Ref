import { requirePortalRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { PortalShell } from "@/components/portal-shell";
import { markAttendance } from "@/app/organisation/actions";

type Session = { id: string; title: string; starts_at: string; ends_at: string; status: string };
type Cohort = { id: string; title: string; status: string; cohort_sessions: Session[] | null };
type Assignment = { cohort_id: string; cohorts: Cohort | Cohort[] | null };
type Student = { id: string; full_name: string };
type Enrolment = { student_id: string; cohort_id: string; student_profiles: Student | Student[] | null };

export default async function FacilitatorPage({ searchParams }: { searchParams: Promise<{ attendance?: string }> }) {
  const { attendance } = await searchParams;
  const user = await requirePortalRole("facilitator");
  const supabase = await createClient();
  const { data: assignments, error: assignmentError } = await supabase.from("cohort_facilitators").select("cohort_id, cohorts(id, title, status, cohort_sessions(id, title, starts_at, ends_at, status))").eq("facilitator_user_id", user.id);
  const cohortIds = (assignments ?? []).map((item) => item.cohort_id);
  const { data: enrolmentData, error: enrolmentError } = cohortIds.length ? await supabase.from("enrolments").select("student_id, cohort_id, student_profiles(id, full_name)").in("cohort_id", cohortIds).eq("status", "verified") : { data: [], error: null };
  const enrolments = (enrolmentData ?? []) as unknown as Enrolment[];
  const notice = attendance === "saved" ? "Attendance has been saved." : attendance === "invalid" ? "Check the attendance details and try again." : attendance === "failed" ? "Attendance could not be saved. Refresh and try again." : attendance === "unavailable" ? "That session is no longer available." : null;

  return <PortalShell area="Facilitator" email={user.email ?? ""} eyebrow="Training delivery" title="Your facilitator workspace" description="View only the cohorts assigned to you, their scheduled sessions and verified students. Record attendance securely for each session.">
    {notice ? <p role="status" className="mb-5 rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink/70">{notice}</p> : null}
    {assignmentError || enrolmentError ? <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Your assigned training information could not be loaded. Please refresh or contact the programme administrator.</p> : cohortIds.length ? <div className="grid gap-5">
      {(assignments as unknown as Assignment[]).map((assignment) => {
        const cohort = Array.isArray(assignment.cohorts) ? assignment.cohorts[0] : assignment.cohorts;
        if (!cohort) return null;
        const students = enrolments.filter((item) => item.cohort_id === cohort.id);
        return <section key={cohort.id} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow">Assigned cohort</p><h2 className="mt-2 text-xl font-semibold">{cohort.title}</h2></div><span className="rounded-full bg-mint px-3 py-1 text-xs font-semibold capitalize text-forest">{cohort.status.replaceAll("_", " ")}</span></div>
          {cohort.cohort_sessions?.length ? <div className="mt-5 grid gap-4">{cohort.cohort_sessions.map((session) => <article key={session.id} className="rounded-xl border border-ink/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">{session.title}</h3><p className="mt-1 text-xs text-ink/50">{new Date(session.starts_at).toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" })} – {new Date(session.ends_at).toLocaleTimeString("en-GH", { timeStyle: "short" })}</p></div><span className="text-[10px] font-semibold capitalize text-ink/50">{session.status}</span></div>
            {students.length ? <div className="mt-4 divide-y divide-ink/10">{students.map((item) => { const profile = Array.isArray(item.student_profiles) ? item.student_profiles[0] : item.student_profiles; return <form key={item.student_id} action={markAttendance} className="grid gap-2 py-3 sm:grid-cols-[1fr_140px_1fr_auto] sm:items-center"><input type="hidden" name="session_id" value={session.id}/><input type="hidden" name="student_id" value={item.student_id}/><span className="text-sm font-medium">{profile?.full_name ?? "Verified student"}</span><select name="status" defaultValue="present" className="rounded-lg border border-ink/15 px-3 py-2 text-xs"><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="excused">Excused</option></select><input name="note" maxLength={500} placeholder="Optional note" className="rounded-lg border border-ink/15 px-3 py-2 text-xs"/><button type="submit" className="rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white">Save</button></form>; })}</div> : <p className="mt-4 text-sm text-ink/50">No verified students are currently enrolled.</p>}
          </article>)}</div> : <p className="mt-5 rounded-xl bg-paper p-4 text-sm text-ink/55">No sessions have been scheduled for this cohort yet.</p>}
        </section>;
      })}
    </div> : <div className="rounded-2xl border border-dashed border-ink/20 bg-white p-8 text-center"><h2 className="font-semibold">No cohorts assigned yet</h2><p className="mt-2 text-sm text-ink/55">Your programme manager will assign cohorts to you when delivery is ready.</p></div>}
  </PortalShell>;
}
