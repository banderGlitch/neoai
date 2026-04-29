import { NextRequest, NextResponse } from "next/server";
import { prisma, ensureDemoUser } from "@/lib/db";
import { extractTextFromBuffer, parseResumeText } from "@/lib/resume-parser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const userId = await ensureDemoUser();
    const form = await req.formData();
    const file = form.get("file");
    if (!file || typeof (file as File).arrayBuffer !== "function") {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }
    const f = file as File;
    if (f.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "File too large (max 10MB)" }, { status: 413 });
    }
    const buf = Buffer.from(await f.arrayBuffer());
    const text = await extractTextFromBuffer(buf, f.type, f.name);
    if (!text || text.length < 30) {
      return NextResponse.json(
        { error: "Could not extract text from this file. Try a different format." },
        { status: 422 }
      );
    }
    const parsed = parseResumeText(text, f.name);

    await prisma.resume.upsert({
      where: { userId },
      create: {
        userId,
        rawText: parsed.rawText,
        fileName: f.name,
        skillsJson: JSON.stringify(parsed.skills),
        experienceJson: JSON.stringify(parsed.experience),
        projectsJson: JSON.stringify(parsed.projects),
        educationJson: JSON.stringify(parsed.education),
        totalYears: parsed.totalYears,
        primaryRole: parsed.primaryRole ?? undefined,
      },
      update: {
        rawText: parsed.rawText,
        fileName: f.name,
        skillsJson: JSON.stringify(parsed.skills),
        experienceJson: JSON.stringify(parsed.experience),
        projectsJson: JSON.stringify(parsed.projects),
        educationJson: JSON.stringify(parsed.education),
        totalYears: parsed.totalYears,
        primaryRole: parsed.primaryRole ?? undefined,
      },
    });

    return NextResponse.json({
      ok: true,
      skills: parsed.skills,
      totalYears: parsed.totalYears,
      primaryRole: parsed.primaryRole,
      experience: parsed.experience,
      projects: parsed.projects,
      education: parsed.education,
    });
  } catch (err) {
    console.error("[resume/upload]", err);
    return NextResponse.json(
      { error: (err as Error).message ?? "Upload failed" },
      { status: 500 }
    );
  }
}
