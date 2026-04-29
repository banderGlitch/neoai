import Link from "next/link";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

async function getJobs() {
  const jobs = await prisma.job.findMany({
    orderBy: { postedAt: "desc" },
    include: { _count: { select: { applications: true } } },
  });
  return jobs;
}

export default async function RecruiterPage({
  searchParams,
}: {
  searchParams: { q?: string; cat?: string };
}) {
  const all = await getJobs();
  const q = (searchParams.q ?? "").toLowerCase();
  const cat = searchParams.cat ?? "";
  const filtered = all.filter((j) => {
    if (cat && j.category !== cat) return false;
    if (q && !(j.title.toLowerCase().includes(q) || j.company.toLowerCase().includes(q))) return false;
    return true;
  });

  const categories = Array.from(new Set(all.map((j) => j.category)));

  return (
    <main className="min-h-screen px-4 py-8 max-w-6xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <Link href="/" className="text-neo-700 font-bold flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-neo-500 text-white flex items-center justify-center">N</span>
          Neo Jobs
        </Link>
        <div className="text-xs uppercase tracking-wider text-slate-400">Recruiter dashboard</div>
      </header>

      <section className="mb-6 grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPI label="Active jobs" value={all.length} />
        <KPI
          label="Applications"
          value={all.reduce((acc, j) => acc + j._count.applications, 0)}
        />
        <KPI label="Categories" value={categories.length} />
        <KPI label="Avg applicants" value={Math.round((all.reduce((a, j) => a + j._count.applications, 0) / Math.max(1, all.length)) * 10) / 10} />
      </section>

      <form className="flex flex-wrap gap-2 mb-4">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search by title or company"
          className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
        />
        <select
          name="cat"
          defaultValue={cat}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button className="neo-btn-primary">Filter</button>
      </form>

      <div className="grid md:grid-cols-2 gap-3">
        {filtered.map((j) => (
          <Link
            key={j.id}
            href={`/recruiter/jobs/${j.id}`}
            className="neo-card hover:shadow-pop transition block"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs uppercase tracking-wider text-slate-400">
                  {j.category} · {j.level}
                </div>
                <div className="font-semibold text-slate-900 truncate">{j.title}</div>
                <div className="text-sm text-slate-500 truncate">
                  {j.company} · {j.workMode === "remote" ? "Remote" : j.location}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-2xl font-bold text-neo-600">
                  {j._count.applications}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  applicants
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}

function KPI({ label, value }: { label: string; value: number }) {
  return (
    <div className="neo-card text-center">
      <div className="text-2xl font-bold text-neo-700">{value}</div>
      <div className="text-xs text-slate-500 mt-1">{label}</div>
    </div>
  );
}
