import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export const DEMO_USER_ID = process.env.DEMO_USER_ID ?? "demo-user";

export async function ensureDemoUser() {
  await prisma.user.upsert({
    where: { id: DEMO_USER_ID },
    create: {
      id: DEMO_USER_ID,
      name: "Demo Candidate",
      email: "demo@neo.jobs",
      preferences: {
        create: {
          remoteOnly: false,
          preferredLocations: "Bengaluru,Pune,Hyderabad,Remote",
          autoApply: false,
        },
      },
    },
    update: {},
  });
  return DEMO_USER_ID;
}
