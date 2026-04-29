import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();

async function main() {
  const a = await p.application.deleteMany({ where: { userId: "demo-user" } });
  const f = await p.feedback.deleteMany({ where: { userId: "demo-user" } });
  console.log(`cleared: ${a.count} apps, ${f.count} feedback rows`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await p.$disconnect();
  });
