import { NextRequest, NextResponse } from "next/server";
import { prisma, ensureDemoUser } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await ensureDemoUser();
  const prefs = await prisma.preferences.findUnique({ where: { userId } });
  return NextResponse.json({ preferences: prefs });
}

export async function POST(req: NextRequest) {
  const userId = await ensureDemoUser();
  const body = await req.json();
  const updated = await prisma.preferences.upsert({
    where: { userId },
    create: {
      userId,
      remoteOnly: !!body.remoteOnly,
      preferredLocations: body.preferredLocations ?? "",
      minSalaryLpa: body.minSalaryLpa ?? null,
      roleType: body.roleType ?? null,
      autoApply: !!body.autoApply,
      excludedCompanies: body.excludedCompanies ?? "",
    },
    update: {
      remoteOnly: !!body.remoteOnly,
      preferredLocations: body.preferredLocations ?? "",
      minSalaryLpa: body.minSalaryLpa ?? null,
      roleType: body.roleType ?? null,
      autoApply: !!body.autoApply,
      excludedCompanies: body.excludedCompanies ?? "",
    },
  });
  return NextResponse.json({ ok: true, preferences: updated });
}
