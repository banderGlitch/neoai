import { NextRequest, NextResponse } from "next/server";
import { prisma, ensureDemoUser } from "@/lib/db";
import { canonicalize, displayName } from "@/lib/skills-graph";
import type { SkillEntry } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Body {
  skills: { name: string; years: number }[];
  totalYears?: number;
  primaryRole?: string;
}

function levelFromYears(y: number): SkillEntry["level"] {
  if (y >= 6) return "expert";
  if (y >= 3) return "advanced";
  if (y >= 1) return "intermediate";
  return "beginner";
}

export async function POST(req: NextRequest) {
  try {
    const userId = await ensureDemoUser();
    const body = (await req.json()) as Body;
    const skills: SkillEntry[] = (body.skills ?? [])
      .map((s) => {
        const canon = canonicalize(s.name) ?? s.name.toLowerCase();
        return {
          name: canon,
          display: displayName(canon),
          level: levelFromYears(s.years || 0),
          years: s.years || 0,
          primary: (s.years || 0) >= 2,
        };
      })
      .slice(0, 50);

    const totalYears =
      body.totalYears ??
      (skills.length ? Math.max(...skills.map((s) => s.years)) : 0);

    await prisma.resume.upsert({
      where: { userId },
      create: {
        userId,
        rawText: "(manually entered)",
        fileName: "manual.json",
        skillsJson: JSON.stringify(skills),
        experienceJson: "[]",
        projectsJson: "[]",
        educationJson: "[]",
        totalYears,
        primaryRole: body.primaryRole,
      },
      update: {
        skillsJson: JSON.stringify(skills),
        totalYears,
        primaryRole: body.primaryRole,
      },
    });
    return NextResponse.json({ ok: true, skills, totalYears });
  } catch (err) {
    console.error("[resume/manual]", err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
