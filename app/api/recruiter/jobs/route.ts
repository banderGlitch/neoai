import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const jobs = await prisma.job.findMany({
    orderBy: { postedAt: "desc" },
    include: {
      _count: { select: { applications: true } },
    },
  });
  return NextResponse.json({
    jobs: jobs.map((j) => ({
      id: j.id,
      title: j.title,
      company: j.company,
      companyType: j.companyType,
      location: j.location,
      workMode: j.workMode,
      category: j.category,
      level: j.level,
      minYears: j.minYears,
      maxYears: j.maxYears,
      requiredSkills: JSON.parse(j.requiredSkillsJson || "[]"),
      applicantCount: j._count.applications,
    })),
  });
}
