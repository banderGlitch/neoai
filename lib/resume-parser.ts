import type {
  EducationEntry,
  ExperienceEntry,
  ParsedResume,
  ProjectEntry,
  SkillEntry,
} from "./types";
import {
  canonicalize,
  displayName,
  extractSkills,
  SKILL_GRAPH,
  categoryOf,
} from "./skills-graph";

/** Extract plain text from PDF / DOCX / TXT buffers. */
export async function extractTextFromBuffer(
  buf: Buffer,
  mime: string,
  fileName?: string
): Promise<string> {
  const lower = (fileName ?? "").toLowerCase();
  if (mime.includes("pdf") || lower.endsWith(".pdf")) {
    // pdf-parse is CJS; dynamic require keeps Next.js happy.
    const pdfParse = (await import("pdf-parse")).default;
    const out = await pdfParse(buf);
    return out.text || "";
  }
  if (
    mime.includes("officedocument.wordprocessingml") ||
    lower.endsWith(".docx")
  ) {
    const mammoth = await import("mammoth");
    const out = await mammoth.extractRawText({ buffer: buf });
    return out.value || "";
  }
  // txt / md / fallback
  return buf.toString("utf8");
}

const ROLE_HINTS: Array<{ role: string; needles: string[] }> = [
  { role: "Frontend Engineer", needles: ["frontend", "front-end", "ui developer", "react developer", "angular developer"] },
  { role: "Backend Engineer", needles: ["backend", "back-end", "api developer", "server-side", "node.js developer", "django developer"] },
  { role: "Full Stack Engineer", needles: ["full stack", "fullstack", "full-stack"] },
  { role: "Mobile Engineer", needles: ["android developer", "ios developer", "react native", "flutter", "mobile app"] },
  { role: "Data Engineer", needles: ["data engineer", "etl", "spark", "airflow", "data pipeline"] },
  { role: "Data Scientist", needles: ["data scientist", "machine learning", "ml engineer", "ai engineer", "deep learning"] },
  { role: "DevOps Engineer", needles: ["devops", "sre", "site reliability", "cloud engineer", "platform engineer"] },
  { role: "QA Engineer", needles: ["qa engineer", "sdet", "test automation", "quality assurance"] },
  { role: "Product Manager", needles: ["product manager", "product owner"] },
  { role: "UX Designer", needles: ["ux designer", "ui/ux", "product designer"] },
];

function inferPrimaryRole(text: string): string | null {
  const lower = text.toLowerCase();
  let best: { role: string; hits: number } | null = null;
  for (const r of ROLE_HINTS) {
    let hits = 0;
    for (const n of r.needles) {
      const re = new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g");
      const m = lower.match(re);
      if (m) hits += m.length;
    }
    if (hits > 0 && (!best || hits > best.hits)) best = { role: r.role, hits };
  }
  return best?.role ?? null;
}

/** Look for "X years" / "X+ years" near a skill mention to estimate per-skill years. */
function estimateYearsForSkill(text: string, skill: string, aliases: string[]): number {
  const lower = text.toLowerCase();
  const variants = [skill, ...aliases];
  let best = 0;
  for (const v of variants) {
    const re = new RegExp(
      `(\\d+(?:\\.\\d+)?)\\s*\\+?\\s*(?:years?|yrs?)[^.\\n]{0,40}?${v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}|${v.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      )}[^.\\n]{0,40}?(\\d+(?:\\.\\d+)?)\\s*\\+?\\s*(?:years?|yrs?)`,
      "gi"
    );
    let match: RegExpExecArray | null;
    while ((match = re.exec(lower))) {
      const n = parseFloat(match[1] ?? match[2]);
      if (!isNaN(n) && n < 30) best = Math.max(best, n);
    }
  }
  return best;
}

function inferTotalYears(text: string): number {
  const lower = text.toLowerCase();
  // 1) explicit "X years of (total) experience"
  const re1 = /(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:total\s+|professional\s+|industry\s+)?experience/gi;
  let best = 0;
  let m: RegExpExecArray | null;
  while ((m = re1.exec(lower))) {
    const n = parseFloat(m[1]);
    if (!isNaN(n) && n < 40) best = Math.max(best, n);
  }
  if (best > 0) return best;

  // 2) infer from year ranges like 2019 - present, 2018 - 2022
  const ranges: Array<[number, number]> = [];
  const reRange = /(20\d{2}|19\d{2})\s*[-–to]+\s*(20\d{2}|19\d{2}|present|current|now)/gi;
  while ((m = reRange.exec(lower))) {
    const start = parseInt(m[1], 10);
    const endRaw = m[2];
    const end = /^\d/.test(endRaw) ? parseInt(endRaw, 10) : new Date().getFullYear();
    if (start > 1980 && end >= start) ranges.push([start, end]);
  }
  if (ranges.length > 0) {
    // merge overlapping intervals
    ranges.sort((a, b) => a[0] - b[0]);
    let total = 0;
    let curStart = ranges[0][0];
    let curEnd = ranges[0][1];
    for (let i = 1; i < ranges.length; i++) {
      const [s, e] = ranges[i];
      if (s <= curEnd) curEnd = Math.max(curEnd, e);
      else {
        total += curEnd - curStart;
        curStart = s;
        curEnd = e;
      }
    }
    total += curEnd - curStart;
    return total;
  }
  return 0;
}

function levelFromYears(years: number): SkillEntry["level"] {
  if (years >= 6) return "expert";
  if (years >= 3) return "advanced";
  if (years >= 1) return "intermediate";
  return "beginner";
}

function findSection(text: string, names: string[]): string | null {
  const lower = text.toLowerCase();
  for (const n of names) {
    const idx = lower.indexOf(n);
    if (idx >= 0) {
      // grab up to 1500 chars after the section header
      const chunk = text.slice(idx, idx + 1800);
      // cut at next obvious section
      const stops = ["education", "experience", "projects", "skills", "certifications", "achievements", "summary", "contact"];
      let stopIdx = chunk.length;
      for (const s of stops) {
        if (s === n) continue;
        const j = chunk.toLowerCase().indexOf("\n" + s);
        if (j > 50 && j < stopIdx) stopIdx = j;
      }
      return chunk.slice(0, stopIdx);
    }
  }
  return null;
}

function extractExperience(text: string): ExperienceEntry[] {
  const section = findSection(text, ["experience", "work experience", "employment"]);
  if (!section) return [];
  const lines = section.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const entries: ExperienceEntry[] = [];
  let current: ExperienceEntry | null = null;
  const yearRe = /(20\d{2}|19\d{2})\s*[-–to]+\s*(20\d{2}|19\d{2}|present|current|now)/i;
  for (const line of lines.slice(1, 25)) {
    const ym = line.match(yearRe);
    if (ym) {
      if (current) entries.push(current);
      const start = parseInt(ym[1], 10);
      const end = /^\d/.test(ym[2]) ? parseInt(ym[2], 10) : undefined;
      // Title and company are often before the dates: "Senior Engineer @ Acme | 2020-2024"
      const head = line.replace(yearRe, "").replace(/[|•·,]+$/, "").trim();
      const [titleMaybe, companyMaybe] = head.split(/\s+(?:at|@|-|\|)\s+/i);
      current = {
        title: titleMaybe || head || "Engineer",
        company: companyMaybe || "Company",
        startYear: start,
        endYear: end,
        description: "",
        skills: [],
      };
    } else if (current) {
      current.description = (current.description + " " + line).slice(0, 600);
    }
  }
  if (current) entries.push(current);
  // attach skills per entry
  for (const e of entries) {
    const found = extractSkills(e.description).slice(0, 8).map((s) => s.name);
    e.skills = found;
  }
  return entries;
}

function extractProjects(text: string): ProjectEntry[] {
  const section = findSection(text, ["projects", "personal projects", "key projects"]);
  if (!section) return [];
  const lines = section.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const projects: ProjectEntry[] = [];
  let current: ProjectEntry | null = null;
  for (const line of lines.slice(1, 30)) {
    if (line.length < 80 && /^[A-Z0-9]/.test(line) && !/[.;]$/.test(line)) {
      if (current) projects.push(current);
      current = { name: line.replace(/[-•·]/g, "").trim().slice(0, 80), description: "", skills: [] };
    } else if (current) {
      current.description = (current.description + " " + line).slice(0, 500);
    }
  }
  if (current) projects.push(current);
  for (const p of projects) {
    p.skills = extractSkills(p.description + " " + p.name).slice(0, 6).map((s) => s.name);
  }
  return projects.slice(0, 6);
}

function extractEducation(text: string): EducationEntry[] {
  const section = findSection(text, ["education", "academic"]);
  if (!section) return [];
  const lines = section.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const out: EducationEntry[] = [];
  for (const line of lines.slice(1, 10)) {
    const yearMatch = line.match(/(19|20)\d{2}/);
    const year = yearMatch ? parseInt(yearMatch[0], 10) : undefined;
    const degreeMatch = line.match(/\b(B\.?Tech|M\.?Tech|B\.?E|M\.?E|BCA|MCA|BSc|MSc|PhD|MBA|Bachelor|Master|Diploma)\b[^,;|]*/i);
    if (degreeMatch) {
      const degree = degreeMatch[0];
      const institution = line.replace(degree, "").replace(/(19|20)\d{2}/, "").replace(/[,•·|]+/g, " ").trim() || "Institution";
      out.push({ institution: institution.slice(0, 80), degree: degree.slice(0, 80), year });
    }
  }
  return out.slice(0, 4);
}

export function parseResumeText(rawText: string, fileName?: string): ParsedResume {
  const text = rawText.replace(/\r/g, "");
  const totalYears = inferTotalYears(text);
  const skillHits = extractSkills(text);

  // Determine primary skills - top by hits in the top half of the resume (where summary lives)
  const head = text.slice(0, Math.min(text.length, 1200));
  const headHits = new Set(extractSkills(head).slice(0, 8).map((s) => s.name));

  const skills: SkillEntry[] = skillHits.slice(0, 30).map((s) => {
    const node = SKILL_GRAPH.find((n) => n.name === s.name)!;
    const years = Math.max(
      estimateYearsForSkill(text, node.name, [node.display.toLowerCase(), ...node.aliases.map((a) => a.toLowerCase())]),
      // soft fallback: scale total experience for top skills
      headHits.has(s.name) ? Math.min(totalYears, totalYears > 0 ? totalYears : 1) : 0
    );
    return {
      name: s.name,
      display: displayName(s.name),
      level: levelFromYears(years || (headHits.has(s.name) ? 1.5 : 0.5)),
      years: Math.round(years * 10) / 10,
      primary: headHits.has(s.name),
    };
  });

  return {
    rawText: text.slice(0, 200_000),
    fileName,
    skills,
    experience: extractExperience(text),
    projects: extractProjects(text),
    education: extractEducation(text),
    totalYears: Math.round(totalYears * 10) / 10,
    primaryRole: inferPrimaryRole(text),
  };
}

export { categoryOf };
