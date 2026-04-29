import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const url = new URL(req.url);
  const minScore = parseInt(url.searchParams.get("minScore") ?? "0", 10);

  const job = await prisma.job.findUnique({
    where: { id: params.id },
    include: {
      questions: { orderBy: { order: "asc" } },
      applications: {
        include: { user: { include: { resume: true } } },
        orderBy: { matchScore: "desc" },
      },
    },
  });
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const applicants = job.applications
    .filter((a) => a.matchScore >= minScore)
    .map((a) => ({
      id: a.id,
      status: a.status,
      matchScore: a.matchScore,
      createdAt: a.createdAt,
      answers: JSON.parse(a.answersJson || "{}"),
      candidate: {
        id: a.user.id,
        name: a.user.name,
        email: a.user.email,
        primaryRole: a.user.resume?.primaryRole ?? null,
        totalYears: a.user.resume?.totalYears ?? 0,
        skills: a.user.resume ? JSON.parse(a.user.resume.skillsJson || "[]") : [],
        resumeFile: a.user.resume?.fileName ?? null,
      },
    }));

  return NextResponse.json({
    job: {
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      workMode: job.workMode,
      category: job.category,
      level: job.level,
      minYears: job.minYears,
      maxYears: job.maxYears,
      requiredSkills: JSON.parse(job.requiredSkillsJson || "[]"),
      questions: job.questions.map((q) => ({
        id: q.id,
        question: q.question,
        type: q.type,
        options: JSON.parse(q.optionsJson || "[]"),
      })),
    },
    applicants,
  });
}
