import { NextRequest, NextResponse } from "next/server";
import { prisma, ensureDemoUser } from "@/lib/db";

export const dynamic = "force-dynamic";

interface Body {
  jobId: string;
  matchScore?: number;
  answers?: Record<string, string | string[] | number>;
  status?: "applied" | "skipped" | "pending";
}

export async function POST(req: NextRequest) {
  const userId = await ensureDemoUser();
  const body = (await req.json()) as Body;
  if (!body.jobId) {
    return NextResponse.json({ error: "jobId required" }, { status: 400 });
  }
  const job = await prisma.job.findUnique({ where: { id: body.jobId } });
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  // Determine status: if there are required questions and no answers => "pending"
  const requiredQs = await prisma.screeningQuestion.count({
    where: { jobId: job.id, required: true },
  });
  const answeredCount = body.answers ? Object.keys(body.answers).length : 0;
  let status = body.status ?? "applied";
  if (status === "applied" && requiredQs > 0 && answeredCount < requiredQs) {
    status = "pending";
  }

  const application = await prisma.application.upsert({
    where: { userId_jobId: { userId, jobId: job.id } },
    create: {
      userId,
      jobId: job.id,
      status,
      matchScore: body.matchScore ?? 0,
      answersJson: JSON.stringify(body.answers ?? {}),
    },
    update: {
      status,
      matchScore: body.matchScore ?? undefined,
      answersJson: JSON.stringify(body.answers ?? {}),
    },
  });

  // Feedback signal for personalization loop
  await prisma.feedback.create({
    data: {
      userId,
      jobId: job.id,
      signal: status === "applied" ? "applied" : status === "skipped" ? "skipped" : "applied",
      category: job.category,
      skillsJson: job.requiredSkillsJson,
    },
  });

  return NextResponse.json({ ok: true, application });
}
