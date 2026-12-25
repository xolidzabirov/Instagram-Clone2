/**
 * Development seed: realistic data for every part of the app.
 * WARNING: wipes all tables of the target database first.
 *
 *   pnpm --filter @ig/api db:seed
 *
 * Accounts: demo / Demo1234 (regular user), admin / Admin1234 (ADMIN), and 40 users / Password1
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedDatabase } from "../src/infra/prisma/seed-empty";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  console.log("Seeding database…");
  const summary = await seedDatabase(prisma, { wipe: true });
  if (summary) console.table(summary);
  console.log("Done. Log in as demo / Demo1234");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
