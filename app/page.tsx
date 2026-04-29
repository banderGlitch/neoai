import Link from "next/link";
import { prisma, ensureDemoUser } from "@/lib/db";

async function getStats() {
  await ensureDemoUser();
  const [jobs, applications, resumes] = await Promise.all([
    prisma.job.count(),
    prisma.application.count(),
    prisma.resume.count(),
  ]);
  return { jobs, applications, resumes };
}

export default async function HomePage() {
  const stats = await getStats();
  return (
    <main className="min-h-screen px-6 py-10 max-w-5xl mx-auto">
      <header className="flex items-center justify-between mb-12">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-neo-500 flex items-center justify-center text-white font-bold">N</div>
          <span className="text-xl font-bold text-neo-700">Neo Jobs</span>
        </div>
        <nav className="flex items-center gap-2">
          <Link href="/profile" className="neo-btn-ghost">Profile</Link>
          <Link href="/recruiter" className="neo-btn-ghost">Recruiter</Link>
          <Link href="/chat" className="neo-btn-primary">Open Neo</Link>
        </nav>
      </header>

      <section className="grid md:grid-cols-2 gap-10 items-center">
        <div>
          <span className="neo-pill text-neo-700 border-neo-200 bg-neo-50">AI job-hunting agent</span>
          <h1 className="mt-4 text-4xl md:text-5xl font-bold leading-tight text-slate-900">
            Upload once. <span className="text-neo-500">Neo applies for you.</span>
          </h1>
          <p className="mt-4 text-slate-600 text-lg">
            Drop your resume. Neo extracts your skills, ranks {stats.jobs}+ live roles by match,
            asks recruiter screening questions in chat, and submits applications on your behalf.
          </p>
          <div className="mt-6 flex gap-3">
            <Link href="/chat" className="neo-btn-primary">Start chatting with Neo</Link>
            <Link href="/profile" className="neo-btn">Edit profile</Link>
          </div>
          <div className="mt-8 grid grid-cols-3 gap-4 max-w-md">
            <Stat label="Jobs in pool" value={stats.jobs} />
            <Stat label="Applications" value={stats.applications} />
            <Stat label="Resumes" value={stats.resumes} />
          </div>
        </div>

        <div className="neo-card shadow-pop">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-neo-500 text-white text-sm font-bold flex items-center justify-center">N</div>
            <span className="font-semibold text-neo-700">Neo</span>
            <span className="ml-auto neo-pill">Conversational agent</span>
          </div>
          <ul className="mt-5 space-y-3 text-sm text-slate-700">
            <FeatureBullet n={1} title="Resume Intelligence" desc="PDF/DOCX parsing, skill graph extraction, per-skill years." />
            <FeatureBullet n={2} title="Smart Matching" desc="Weighted scoring on skills, experience, prefs, feedback." />
            <FeatureBullet n={3} title="Dynamic Questions" desc="Role-specific screening, optional Groq-driven follow-ups." />
            <FeatureBullet n={4} title="Auto-Apply" desc="One tap to apply or apply-to-all on a curated batch." />
            <FeatureBullet n={5} title="Recruiter Dashboard" desc="See applicants per job, sorted by match score." />
          </ul>
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="neo-card text-center">
      <div className="text-2xl font-bold text-neo-700">{value}</div>
      <div className="text-xs text-slate-500 mt-1">{label}</div>
    </div>
  );
}

function FeatureBullet({ n, title, desc }: { n: number; title: string; desc: string }) {
  return (
    <li className="flex gap-3">
      <span className="w-6 h-6 shrink-0 rounded-full bg-neo-50 text-neo-700 text-xs font-bold flex items-center justify-center border border-neo-200">{n}</span>
      <div>
        <div className="font-semibold text-slate-800">{title}</div>
        <div className="text-slate-500 text-xs">{desc}</div>
      </div>
    </li>
  );
}
