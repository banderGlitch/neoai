import Link from "next/link";
import { prisma } from "@/lib/db";
import { displayName } from "@/lib/skills-graph";
import { ScoreFilter } from "./ScoreFilter";

export const dynamic = "force-dynamic";

async function getJob(id: string, minScore: number) {
  const job = await prisma.job.findUnique({
    where: { id },
    include: {
      questions: { orderBy: { order: "asc" } },
      applications: {
        include: { user: { include: { resume: true } } },
        orderBy: { matchScore: "desc" },
      },
    },
  });
  if (!job) return null;
  return {
    job,
    applicants: job.applications.filter((a) => a.matchScore >= minScore),
  };
}

export default async function RecruiterJobPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { min?: string };
}) {
  const minScore = parseInt(searchParams.min ?? "0", 10);
  const data = await getJob(params.id, minScore);
  if (!data) {
    return (
      <main className="p-10 text-center text-slate-500">
        Job not found. <Link className="underline text-neo-600" href="/recruiter">Back</Link>
      </main>
    );
  }
  const { job, applicants } = data;
  const requiredSkills = JSON.parse(job.requiredSkillsJson || "[]") as string[];

  return (
    <main className="min-h-screen px-4 py-8 max-w-5xl mx-auto">
      <Link href="/recruiter" className="text-sm text-neo-600 hover:underline">← Back to dashboard</Link>

      <section className="mt-4 neo-card">
        <div className="text-xs uppercase tracking-wider text-slate-400">{job.category} · {job.level}</div>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">{job.title}</h1>
        <p className="text-slate-500">{job.company} · {job.workMode === "remote" ? "Remote" : job.location}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {requiredSkills.map((s) => (
            <span key={s} className="neo-pill bg-neo-50 border-neo-200 text-neo-700">{displayName(s)}</span>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-slate-900">Applicants ({applicants.length})</h2>
          <ScoreFilter initial={minScore} />
        </div>

        {applicants.length === 0 ? (
          <div className="neo-card text-center text-slate-400">No applicants yet matching this filter.</div>
        ) : (
          <div className="space-y-3">
            {applicants.map((a) => {
              const skills: { display: string; years: number }[] = a.user.resume
                ? JSON.parse(a.user.resume.skillsJson || "[]")
                : [];
              const answers: Record<string, string | string[] | number> = JSON.parse(a.answersJson || "{}");
              return (
                <div key={a.id} className="neo-card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold">{a.user.name ?? "Candidate"}</div>
                      <div className="text-xs text-slate-500">
                        {a.user.email} · {a.user.resume?.primaryRole ?? "Engineer"} ·{" "}
                        {a.user.resume?.totalYears ?? 0}y
                      </div>
                    </div>
                    <StatusBadge status={a.status} score={a.matchScore} />
                  </div>

                  {skills.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {skills.slice(0, 8).map((s, i) => (
                        <span key={i} className="neo-pill">
                          {s.display} · {s.years}y
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {Object.keys(answers).length > 0 ? (
                    <div className="mt-3 border-t border-slate-100 pt-3">
                      <div className="text-xs uppercase tracking-wider text-slate-400 mb-1">Answers</div>
                      <div className="space-y-1 text-sm">
                        {job.questions.map((q) => {
                          const v = answers[q.id];
                          if (v === undefined || v === null || v === "") return null;
                          return (
                            <div key={q.id}>
                              <div className="text-slate-500">{q.question}</div>
                              <div className="text-slate-800">
                                {Array.isArray(v) ? v.join(", ") : String(v)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

function StatusBadge({ status, score }: { status: string; score: number }) {
  const color =
    status === "applied"
      ? "bg-emerald-100 text-emerald-700"
      : status === "pending"
      ? "bg-amber-100 text-amber-700"
      : "bg-slate-100 text-slate-600";
  return (
    <div className="text-right shrink-0">
      <div className="text-xl font-bold text-neo-600">{score}</div>
      <div className="text-[10px] uppercase tracking-wider text-slate-400">match</div>
      <span className={`mt-1 inline-block px-2 py-0.5 text-[10px] uppercase rounded-full ${color}`}>
        {status}
      </span>
    </div>
  );
}
