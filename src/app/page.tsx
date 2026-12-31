const trades = [
  {
    number: "01",
    title: "Refrigeration",
    description:
      "Build practical skills in refrigeration systems, maintenance, fault-finding, and safe working practices.",
    tag: "Cooling systems",
  },
  {
    number: "02",
    title: "Cold Room",
    description:
      "Explore the installation, operation, and servicing of cold-room systems used across essential industries.",
    tag: "Commercial cooling",
  },
  {
    number: "03",
    title: "Air Conditioning",
    description:
      "Develop hands-on knowledge of AC installation, servicing, diagnostics, and responsible maintenance.",
    tag: "Installation & servicing",
  },
];

const steps = [
  ["01", "A school applies", "Schools submit their details for programme review and approval."],
  ["02", "Students enrol", "Eligible students apply to a specific school cohort."],
  ["03", "Applications are verified", "Authorised reviewers check enrolments before they count."],
  ["04", "Training is scheduled", "When a cohort reaches its target, the team can plan delivery."],
];

export default function HomePage() {
  return (
    <main>
      <header className="border-b border-black/5 bg-paper">
        <div className="container-shell flex min-h-[82px] items-center justify-between gap-6">
          <a href="#" className="flex items-center gap-3" aria-label="Skills for Tomorrow home">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest text-sm font-black text-white">
              ST
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-extrabold tracking-tight">SKILLS FOR TOMORROW</span>
              <span className="mt-1 block text-[10px] font-semibold tracking-[0.18em] text-black/45">
                VOCATIONAL TRAINING
              </span>
            </span>
          </a>

          <nav aria-label="Main navigation" className="hidden items-center gap-8 text-sm font-medium text-ink/70 lg:flex">
            <a className="transition hover:text-forest" href="#trades">Our trades</a>
            <a className="transition hover:text-forest" href="#how-it-works">How it works</a>
            <a className="transition hover:text-forest" href="#schools">Schools</a>
            <a className="transition hover:text-forest" href="#partners">Partners</a>
          </nav>

          <div className="flex items-center gap-3">
            <a href="/login" className="inline-flex rounded-full border border-ink/15 px-4 py-3 text-sm font-bold text-ink transition hover:border-forest hover:text-forest">
              Sign in
            </a>
            <a
              href="#partners"
              className="hidden rounded-full bg-forest px-5 py-3 text-sm font-bold text-white transition hover:bg-[#104b3c] focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2 sm:inline-flex"
            >
              Get involved <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-paper">
        <div className="pointer-events-none absolute -right-40 -top-44 h-[560px] w-[560px] rounded-full border border-forest/10" />
        <div className="pointer-events-none absolute -right-16 -top-20 h-[320px] w-[320px] rounded-full border border-forest/10" />
        <div className="container-shell grid items-center gap-14 py-20 md:min-h-[650px] md:grid-cols-[1.05fr_0.95fr] md:py-24">
          <div className="relative z-10">
            <span className="eyebrow">Practical skills. Real opportunities.</span>
            <h1 className="mt-7 max-w-[680px] text-5xl font-semibold leading-[1.06] tracking-[-0.055em] text-ink sm:text-6xl lg:text-[72px]">
              Skills that open doors to <span className="text-forest">what&apos;s next.</span>
            </h1>
            <p className="mt-7 max-w-[540px] text-base leading-8 text-ink/65 sm:text-lg">
              We connect schools and students to hands-on vocational training that builds confidence, practical ability, and pathways to opportunity.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a href="#how-it-works" className="rounded-full bg-forest px-7 py-4 text-sm font-bold text-white shadow-soft transition hover:-translate-y-0.5 hover:bg-[#104b3c]">
                How it works <span aria-hidden="true">↗</span>
              </a>
              <a href="#trades" className="rounded-full border border-ink/15 px-7 py-4 text-sm font-bold text-ink transition hover:border-forest hover:text-forest">
                Explore our trades
              </a>
            </div>
            <div className="mt-12 flex items-center gap-4 border-t border-ink/10 pt-6">
              <div className="flex -space-x-2" aria-hidden="true">
                <span className="h-8 w-8 rounded-full border-2 border-paper bg-[#c8dfcf]" />
                <span className="h-8 w-8 rounded-full border-2 border-paper bg-[#e7d7b9]" />
                <span className="h-8 w-8 rounded-full border-2 border-paper bg-[#b7c9d8]" />
              </div>
              <p className="text-xs leading-5 text-ink/55">
                A practical pathway from school enrolment<br />to hands-on training.
              </p>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[510px]">
            <div className="absolute -inset-5 rotate-3 rounded-[34px] bg-[#e7eee5]" />
            <div className="relative overflow-hidden rounded-[28px] bg-[#173e34] p-7 text-white shadow-soft sm:p-9">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-[0.16em] text-white/55">THE COHORT MODEL</span>
                <span className="rounded-full border border-white/20 px-3 py-1 text-[10px] font-semibold text-[#b9e4c8]">15 STUDENTS</span>
              </div>
              <div className="mt-12">
                <p className="text-sm text-white/60">A clear goal. A shared journey.</p>
                <p className="mt-2 text-6xl font-semibold tracking-[-0.06em]">15<span className="ml-2 text-2xl text-white/45">/ cohort</span></p>
                <p className="mt-4 max-w-[300px] text-sm leading-6 text-white/65">
                  Each training cohort has its own enrolment target, verification process, and schedule.
                </p>
              </div>
              <div className="mt-12 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white/75">Verified enrolments</span>
                  <span className="text-white/45">Progress tracked per cohort</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full w-2/3 rounded-full bg-[#a8dfb9]" />
                </div>
                <p className="text-[11px] text-white/40">Illustrative progress indicator — live figures will appear when programme data is available.</p>
              </div>
              <div className="mt-10 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-white/45">Learn</span>
                  <p className="mt-2 text-sm font-semibold">Practical skills</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-white/45">Grow</span>
                  <p className="mt-2 text-sm font-semibold">New opportunities</p>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-5 hidden rounded-2xl bg-white px-5 py-4 shadow-soft sm:block">
              <p className="text-[10px] font-bold uppercase tracking-wider text-forest">Built around people</p>
              <p className="mt-1 text-sm font-semibold text-ink">Schools. Students. Skills.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="trades" className="section-space bg-white">
        <div className="container-shell">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <span className="eyebrow">Learn by doing</span>
              <h2 className="mt-5 max-w-[580px] text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                Skills shaped around real work.
              </h2>
            </div>
            <p className="max-w-[390px] text-sm leading-7 text-ink/60">
              Focused vocational pathways introduce learners to practical trades and the knowledge needed to keep developing.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {trades.map((trade) => (
              <article key={trade.number} className="group rounded-3xl border border-ink/10 bg-paper p-7 transition hover:-translate-y-1 hover:border-forest/30 hover:shadow-soft">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-widest text-forest">{trade.number}</span>
                  <span className="text-xl text-forest transition group-hover:translate-x-1" aria-hidden="true">↗</span>
                </div>
                <p className="mt-12 text-[10px] font-bold uppercase tracking-[0.14em] text-ink/40">{trade.tag}</p>
                <h3 className="mt-2 text-xl font-semibold tracking-tight">{trade.title}</h3>
                <p className="mt-4 text-sm leading-7 text-ink/60">{trade.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="section-space bg-[#edf3ed]">
        <div className="container-shell">
          <span className="eyebrow">A clear path forward</span>
          <div className="mt-5 grid gap-10 md:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">
                From school application to scheduled training.
              </h2>
              <p className="mt-5 max-w-sm text-sm leading-7 text-ink/60">
                Every cohort moves through a transparent process. Verified enrolments determine readiness, while each school can manage more than one cohort.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {steps.map(([number, title, description]) => (
                <article key={number} className="rounded-2xl border border-ink/10 bg-white p-6">
                  <span className="text-xs font-bold text-forest">{number}</span>
                  <h3 className="mt-5 text-lg font-semibold">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-ink/60">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="schools" className="section-space bg-white">
        <div className="container-shell grid items-center gap-10 md:grid-cols-[1fr_0.85fr]">
          <div>
            <span className="eyebrow">Schools & progress</span>
            <h2 className="mt-5 max-w-[540px] text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">
              Every cohort has a goal. Every learner has a place.
            </h2>
            <p className="mt-5 max-w-[520px] text-sm leading-7 text-ink/60">
              Approved school and cohort progress will be shared here as the programme grows. Public updates will use verified aggregate figures and protect student privacy.
            </p>
            <a href="#apply" className="mt-7 inline-flex rounded-full border border-ink/15 px-6 py-3 text-sm font-bold transition hover:border-forest hover:text-forest">
              Application information <span className="ml-2" aria-hidden="true">↗</span>
            </a>
          </div>
          <div className="rounded-3xl bg-paper p-8 sm:p-10">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">Progress, made clear</span>
            <div className="mt-8 space-y-5">
              {["School approval", "Student verification", "Cohort readiness"].map((item, index) => (
                <div key={item} className="flex items-center gap-4 border-b border-ink/10 pb-5 last:border-0 last:pb-0">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-mint text-xs font-bold text-forest">0{index + 1}</span>
                  <div>
                    <p className="text-sm font-semibold">{item}</p>
                    <p className="mt-1 text-xs text-ink/50">Tracked through the programme workflow</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="partners" className="section-space bg-forest text-white">
        <div className="container-shell grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <span className="eyebrow !text-[#b9e4c8]">Make an impact together</span>
            <h2 className="mt-5 max-w-[650px] text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">
              Help make practical training accessible to more learners.
            </h2>
            <p className="mt-5 max-w-[570px] text-sm leading-7 text-white/65">
              Work with the programme, support a school, or help fund a training cohort. Partnership and donation journeys will be handled separately and transparently.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:flex-col">
            <a href="#apply" className="rounded-full bg-white px-6 py-3.5 text-center text-sm font-bold text-forest transition hover:bg-[#e6f2e9]">Partnership information ↗</a>
            <a href="#schools" className="rounded-full border border-white/30 px-6 py-3.5 text-center text-sm font-bold text-white transition hover:bg-white/10">View programme progress</a>
          </div>
        </div>
      </section>

      <section id="apply" className="section-space bg-paper">
        <div className="container-shell text-center">
          <span className="eyebrow">Take the next step</span>
          <h2 className="mx-auto mt-5 max-w-[650px] text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
            Be part of a future built with practical skills.
          </h2>
          <p className="mx-auto mt-5 max-w-[510px] text-sm leading-7 text-ink/60">
            The public application forms are still being prepared. Programme team members can already use the secure sign-in page; school and student applications will be enabled here when their review workflows are ready.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href="#schools" className="rounded-full bg-forest px-7 py-4 text-sm font-bold text-white transition hover:bg-[#104b3c]">For schools ↗</a>
            <a href="#trades" className="rounded-full border border-ink/15 px-7 py-4 text-sm font-bold transition hover:border-forest hover:text-forest">Explore student pathways ↗</a>
          </div>
          <p className="mt-5 text-[11px] text-ink/40">Applications are not yet open. Please use the sign-in link only if the programme team has already created an account for you.</p>
        </div>
      </section>

      <footer className="border-t border-ink/10 bg-white py-8">
        <div className="container-shell flex flex-col justify-between gap-4 text-xs text-ink/50 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Skills for Tomorrow. Built around opportunity.</p>
          <div className="flex gap-5">
            <a href="#trades" className="hover:text-forest">Our trades</a>
            <a href="#schools" className="hover:text-forest">Schools</a>
            <a href="#partners" className="hover:text-forest">Partners</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
