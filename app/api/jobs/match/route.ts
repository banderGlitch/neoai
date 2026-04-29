import { NextResponse } from "next/server";
import { prisma, ensureDemoUser } from "@/lib/db";
import { buildUserSignals, scoreJob, type RawJob } from "@/lib/job-matcher";
import type { ParsedResume, JobCardDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const limit = Math.min(50, parseInt(url.searchParams.get("limit") ?? "12", 10));
  const excludeApplied = url.searchParams.get("excludeApplied") !== "false";

  const userId = await ensureDemoUser();
  const [resume, prefs, jobs, applications, feedback] = await Promise.all([
    prisma.resume.findUnique({ where: { userId } }),
    prisma.preferences.findUnique({ where: { userId } }),
    prisma.job.findMany({ orderBy: { postedAt: "desc" } }),
    prisma.application.findMany({ where: { userId } }),
    prisma.feedback.findMany({ where: { userId } }),
  ]);

  if (!resume) {
    return NextResponse.json({ jobs: [], needsResume: true });
  }

  const parsed: ParsedResume = {
    rawText: resume.rawText,
    fileName: resume.fileName ?? undefined,
    skills: JSON.parse(resume.skillsJson || "[]"),
    experience: JSON.parse(resume.experienceJson || "[]"),
    projects: JSON.parse(resume.projectsJson || "[]"),
    education: JSON.parse(resume.educationJson || "[]"),
    totalYears: resume.totalYears,
    primaryRole: resume.primaryRole,
  };

  const seenJobIds = new Set(applications.map((a) => a.jobId));
  const signals = buildUserSignals(feedback);

  const preferences = {
    remoteOnly: prefs?.remoteOnly ?? false,
    preferredLocations: (prefs?.preferredLocations ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    excludedCompanies: (prefs?.excludedCompanies ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  };

  const scored = jobs
    .filter((j) => !preferences.excludedCompanies.includes(j.company.toLowerCase()))
    .filter((j) => !excludeApplied || !seenJobIds.has(j.id))
    .map((j) => {
      const raw: RawJob = {
        id: j.id,
        title: j.title,
        category: j.category,
        level: j.level,
        minYears: j.minYears,
        maxYears: j.maxYears,
        workMode: j.workMode,
        location: j.location,
        requiredSkills: JSON.parse(j.requiredSkillsJson || "[]"),
        niceToHaveSkills: JSON.parse(j.niceToHaveSkillsJson || "[]"),
      };
      const score = scoreJob(raw, parsed, preferences, signals);
      const card: JobCardDTO = {
        id: j.id,
        title: j.title,
        company: j.company,
        companyType: j.companyType,
        location: j.location,
        workMode: j.workMode,
        level: j.level,
        category: j.category,
        tagline: j.tagline,
        minYears: j.minYears,
        maxYears: j.maxYears,
        salaryLpaMin: j.salaryLpaMin ?? null,
        salaryLpaMax: j.salaryLpaMax ?? null,
        description: j.description,
        requiredSkills: raw.requiredSkills,
        niceToHaveSkills: raw.niceToHaveSkills,
        matchScore: score.total,
        matchReasons: score.reasons,
      };
      return card;
    })
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, limit);

  return NextResponse.json({
    jobs: scored,
    user: {
      totalYears: parsed.totalYears,
      primaryRole: parsed.primaryRole,
      topSkills: parsed.skills.slice(0, 8),
    },
  });
}
