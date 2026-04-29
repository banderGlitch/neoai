import type { ParsedResume } from "./types";
import { categoryOf, relatedOf } from "./skills-graph";

export interface RawJob {
  id: string;
  title: string;
  category: string;
  level: string;
  minYears: number;
  maxYears: number;
  workMode: string;
  location: string;
  requiredSkills: string[]; // canonical
  niceToHaveSkills: string[];
}

export interface UserSignals {
  appliedCategories: Map<string, number>;
  skippedCategories: Map<string, number>;
  appliedSkills: Map<string, number>;
  skippedSkills: Map<string, number>;
}

export interface Preferences {
  remoteOnly: boolean;
  preferredLocations: string[]; // lowercased
  excludedCompanies: string[];
}

export interface ScoreBreakdown {
  total: number; // 0..100
  skills: number;
  experience: number;
  preferences: number;
  feedback: number;
  reasons: string[];
}

const W_SKILLS = 0.55;
const W_EXP = 0.25;
const W_PREFS = 0.1;
const W_FEEDBACK = 0.1;

export function scoreJob(
  job: RawJob,
  resume: ParsedResume,
  prefs: Preferences,
  signals: UserSignals
): ScoreBreakdown {
  const reasons: string[] = [];

  // -------- Skills ----------
  // Required skills carry the bulk of the weight (max 85). Nice-to-haves can
  // top up to ~15. Missing-required has a sharp penalty so a 0/1 required
  // match never reaches "great" territory.
  const userSkillSet = new Set(resume.skills.map((s) => s.name));
  let required = 0;
  let requiredHits = 0;
  let related = 0;
  const matched: string[] = [];
  const missing: string[] = [];
  for (const s of job.requiredSkills) {
    required += 1;
    if (userSkillSet.has(s)) {
      requiredHits += 1;
      matched.push(s);
    } else {
      const overlap = relatedOf(s).some((r) => userSkillSet.has(r));
      if (overlap) related += 0.35;
      missing.push(s);
    }
  }
  let niceHits = 0;
  for (const s of job.niceToHaveSkills) {
    if (userSkillSet.has(s)) niceHits += 1;
  }
  const requiredCoverage = (requiredHits + related) / Math.max(1, required); // 0..1
  const niceCoverage =
    job.niceToHaveSkills.length > 0
      ? Math.min(1, niceHits / job.niceToHaveSkills.length)
      : 0;
  let skillScore = requiredCoverage * 85 + niceCoverage * 15;
  // Penalty: each missing required skill on a small required set hurts
  if (required <= 4 && requiredHits === 0) skillScore = Math.min(skillScore, 25);
  skillScore = Math.max(0, Math.min(100, skillScore));
  if (matched.length > 0)
    reasons.push(`Matches ${matched.length}/${required} required skills`);
  if (missing.length > 0 && missing.length <= 2)
    reasons.push(`Missing: ${missing.join(", ")}`);

  // -------- Experience ----------
  const y = resume.totalYears;
  let expScore: number;
  if (y >= job.minYears && y <= job.maxYears) {
    expScore = 100;
    reasons.push(`Experience fits (${y}y vs ${job.minYears}-${job.maxYears}y)`);
  } else if (y < job.minYears) {
    const gap = job.minYears - y;
    expScore = Math.max(0, 100 - gap * 30);
    if (gap >= 1) reasons.push(`${gap.toFixed(1)}y below required experience`);
  } else {
    const gap = y - job.maxYears;
    expScore = Math.max(40, 100 - gap * 10);
  }

  // -------- Preferences ----------
  let prefScore = 70;
  const loc = job.location.toLowerCase();
  if (prefs.remoteOnly) {
    prefScore = job.workMode.toLowerCase() === "remote" ? 100 : 20;
    if (job.workMode.toLowerCase() === "remote") reasons.push("Remote role");
  } else if (prefs.preferredLocations.length > 0) {
    const hit = prefs.preferredLocations.some(
      (p) => loc.includes(p) || p === "remote"
    );
    prefScore = hit ? 100 : 50;
    if (hit) reasons.push("Preferred location");
  }

  // -------- Feedback / personalization ----------
  let feedbackScore = 50;
  const appliedCat = signals.appliedCategories.get(job.category) ?? 0;
  const skippedCat = signals.skippedCategories.get(job.category) ?? 0;
  feedbackScore += appliedCat * 8;
  feedbackScore -= skippedCat * 6;
  for (const s of job.requiredSkills) {
    feedbackScore += (signals.appliedSkills.get(s) ?? 0) * 2;
    feedbackScore -= (signals.skippedSkills.get(s) ?? 0) * 1.5;
  }
  feedbackScore = Math.max(0, Math.min(100, feedbackScore));
  if (appliedCat >= 2) reasons.push("Similar to roles you applied to");

  const total =
    skillScore * W_SKILLS +
    expScore * W_EXP +
    prefScore * W_PREFS +
    feedbackScore * W_FEEDBACK;

  return {
    total: Math.round(total),
    skills: Math.round(skillScore),
    experience: Math.round(expScore),
    preferences: Math.round(prefScore),
    feedback: Math.round(feedbackScore),
    reasons: reasons.slice(0, 4),
  };
}

export function buildUserSignals(
  feedback: { signal: string; category?: string | null; skillsJson: string }[]
): UserSignals {
  const sig: UserSignals = {
    appliedCategories: new Map(),
    skippedCategories: new Map(),
    appliedSkills: new Map(),
    skippedSkills: new Map(),
  };
  for (const f of feedback) {
    let skills: string[] = [];
    try {
      skills = JSON.parse(f.skillsJson || "[]");
    } catch {}
    const catMap =
      f.signal === "applied" ? sig.appliedCategories : sig.skippedCategories;
    const skillMap =
      f.signal === "applied" ? sig.appliedSkills : sig.skippedSkills;
    if (f.category)
      catMap.set(f.category, (catMap.get(f.category) ?? 0) + 1);
    for (const s of skills) {
      skillMap.set(s, (skillMap.get(s) ?? 0) + 1);
    }
  }
  return sig;
}

export { categoryOf };
