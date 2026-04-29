import { NextResponse } from "next/server";
import { prisma, ensureDemoUser } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await ensureDemoUser();
  const apps = await prisma.application.findMany({
    where: { userId },
    include: { job: true },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({
    applications: apps.map((a) => ({
      id: a.id,
      status: a.status,
      matchScore: a.matchScore,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
      answers: JSON.parse(a.answersJson || "{}"),
      job: {
        id: a.job.id,
        title: a.job.title,
        company: a.job.company,
        location: a.job.location,
        workMode: a.job.workMode,
        category: a.job.category,
      },
    })),
  });
}
