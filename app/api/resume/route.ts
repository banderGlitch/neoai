import { NextResponse } from "next/server";
import { prisma, ensureDemoUser } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await ensureDemoUser();
  const resume = await prisma.resume.findUnique({ where: { userId } });
  if (!resume) return NextResponse.json({ resume: null });
  return NextResponse.json({
    resume: {
      fileName: resume.fileName,
      uploadedAt: resume.uploadedAt,
      totalYears: resume.totalYears,
      primaryRole: resume.primaryRole,
      skills: JSON.parse(resume.skillsJson || "[]"),
      experience: JSON.parse(resume.experienceJson || "[]"),
      projects: JSON.parse(resume.projectsJson || "[]"),
      education: JSON.parse(resume.educationJson || "[]"),
    },
  });
}
