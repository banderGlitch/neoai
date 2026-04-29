import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { dynamicQuestionsForJob } from "@/lib/question-generator";
import type { ScreeningQuestionDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const job = await prisma.job.findUnique({
    where: { id: params.id },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const questions: ScreeningQuestionDTO[] = job.questions.map((q) => ({
    id: q.id,
    question: q.question,
    type: q.type as ScreeningQuestionDTO["type"],
    options: JSON.parse(q.optionsJson || "[]"),
    required: q.required,
  }));

  return NextResponse.json({ questions });
}

// Optional: regenerate (Groq-backed) if user wants fresh questions for this job.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const job = await prisma.job.findUnique({ where: { id: params.id } });
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const fresh = await dynamicQuestionsForJob({
    title: job.title,
    company: job.company,
    category: job.category,
    level: job.level,
    requiredSkills: JSON.parse(job.requiredSkillsJson || "[]"),
  });
  await prisma.screeningQuestion.deleteMany({ where: { jobId: job.id } });
  await prisma.screeningQuestion.createMany({
    data: fresh.map((q, idx) => ({
      jobId: job.id,
      question: q.question,
      type: q.type,
      optionsJson: JSON.stringify(q.options),
      required: q.required,
      order: idx,
    })),
  });
  const list = await prisma.screeningQuestion.findMany({
    where: { jobId: job.id },
    orderBy: { order: "asc" },
  });
  return NextResponse.json({
    questions: list.map((q) => ({
      id: q.id,
      question: q.question,
      type: q.type,
      options: JSON.parse(q.optionsJson || "[]"),
      required: q.required,
    })),
  });
}
