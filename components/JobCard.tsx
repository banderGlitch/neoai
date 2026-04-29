"use client";
import type { JobCardDTO } from "@/lib/types";
import { displayName } from "@/lib/skills-graph";
import clsx from "clsx";

function CompanyAvatar({ company }: { company: string }) {
  const letter = company.charAt(0).toUpperCase();
  const palette = [
    "bg-rose-100 text-rose-600",
    "bg-violet-100 text-violet-600",
    "bg-amber-100 text-amber-600",
    "bg-emerald-100 text-emerald-600",
    "bg-sky-100 text-sky-600",
    "bg-pink-100 text-pink-600",
    "bg-indigo-100 text-indigo-600",
  ];
  const idx = company.charCodeAt(0) % palette.length;
  return (
    <div className={clsx("w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg shrink-0", palette[idx])}>
      {letter}
    </div>
  );
}

export function JobCard({
  job,
  selected,
  onToggle,
  onApply,
  onSkip,
  onSeeMore,
}: {
  job: JobCardDTO;
  selected?: boolean;
  onToggle?: () => void;
  onApply?: () => void;
  onSkip?: () => void;
  onSeeMore?: () => void;
}) {
  return (
    <div className="neo-card group transition hover:shadow-pop">
      <div className="flex items-start justify-between gap-3 mb-3">
        <span className="text-[11px] uppercase tracking-wide text-slate-400">Early window closed</span>
        <label className="flex items-center cursor-pointer select-none">
          <input
            type="checkbox"
            checked={!!selected}
            onChange={onToggle}
            className="sr-only peer"
          />
          <span className="w-5 h-5 rounded border border-slate-300 peer-checked:bg-neo-500 peer-checked:border-neo-500 transition flex items-center justify-center">
            {selected ? (
              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M3 8l3.5 3.5L13 5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : null}
          </span>
        </label>
      </div>

      <div className="flex gap-3">
        <CompanyAvatar company={job.company} />
        <div className="min-w-0">
          <h3 className="font-semibold text-[17px] text-slate-900 leading-snug truncate">{job.title}</h3>
          <p className="text-sm text-slate-500 mt-0.5 truncate">
            {job.company} · {job.workMode === "remote" ? "Remote" : `${capitalize(job.workMode)} - ${job.location}`}
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <LevelPill level={job.level} />
            <span className="neo-pill">
              <UsersIcon /> Multiple vacancy
            </span>
            {job.salaryLpaMin ? (
              <span className="neo-pill">
                ₹{job.salaryLpaMin}-{job.salaryLpaMax} LPA
              </span>
            ) : null}
          </div>
        </div>
        <div className="ml-auto text-right shrink-0">
          <ScoreRing score={job.matchScore} />
        </div>
      </div>

      <p className="mt-3 text-sm text-neo-700 font-medium">{job.tagline}</p>

      {job.matchReasons.length > 0 ? (
        <ul className="mt-2 text-xs text-slate-500 space-y-0.5">
          {job.matchReasons.slice(0, 2).map((r, i) => (
            <li key={i}>· {r}</li>
          ))}
        </ul>
      ) : null}

      {(onApply || onSkip || onSeeMore) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {onApply ? (
            <button onClick={onApply} className="neo-btn-primary">
              Apply now
            </button>
          ) : null}
          {onSeeMore ? (
            <button onClick={onSeeMore} className="neo-btn">
              View details
            </button>
          ) : null}
          {onSkip ? (
            <button onClick={onSkip} className="neo-btn-ghost">
              Skip
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function LevelPill({ level }: { level: string }) {
  const map: Record<string, string> = {
    entry: "Entry level",
    mid: "Mid level",
    senior: "Senior",
    lead: "Lead",
  };
  return (
    <span className="neo-pill">
      <LadderIcon /> {map[level] ?? level}
    </span>
  );
}

function ScoreRing({ score }: { score: number }) {
  const color = score >= 80 ? "text-emerald-600" : score >= 60 ? "text-amber-600" : "text-rose-500";
  return (
    <div className={clsx("text-right", color)}>
      <div className="text-xl font-bold leading-none">{score}</div>
      <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">match</div>
    </div>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function UsersIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.2" />
      <path d="M3 19c0-3 3-5 6-5s6 2 6 5" />
      <path d="M15 19c0-2 2-3.5 4-3.5s4 1.5 4 3.5" strokeLinecap="round" />
    </svg>
  );
}
function LadderIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M7 3v18M17 3v18" />
      <path d="M7 8h10M7 13h10M7 18h10" />
    </svg>
  );
}

export { displayName as displaySkill };
