import { NextRequest, NextResponse } from "next/server";
import { prisma, ensureDemoUser } from "@/lib/db";

export const dynamic = "force-dynamic";

interface Body {
  jobIds: string[]; // can be a batch
  reason?: string;
}

export async function POST(req: NextRequest) {
  const userId = await ensureDemoUser();
  const body = (await req.json()) as Body;
  if (!Array.isArray(body.jobIds) || body.jobIds.length === 0) {
    return NextResponse.json({ error: "jobIds required" }, { status: 400 });
  }
  const jobs = await prisma.job.findMany({ where: { id: { in: body.jobIds } } });
  for (const job of jobs) {
    await prisma.application.upsert({
      where: { userId_jobId: { userId, jobId: job.id } },
      create: {
        userId,
        jobId: job.id,
        status: "skipped",
        matchScore: 0,
      },
      update: { status: "skipped" },
    });
    await prisma.feedback.create({
      data: {
        userId,
        jobId: job.id,
        signal: body.reason === "disliked_batch" ? "disliked_batch" : "skipped",
        category: job.category,
        skillsJson: job.requiredSkillsJson,
      },
    });
  }
  return NextResponse.json({ ok: true, count: jobs.length });
}
