import { ensureDemoUserSeeded } from '../server/lib/demoSeed.js';
import { prisma } from '../server/lib/prisma.js';

async function main() {
  const { seeded } = await ensureDemoUserSeeded();
  if (seeded) {
    console.log('Seeded demo account (alex@cadence.app / DemoPass123!) with 9 tasks.');
  } else {
    console.log('Demo user already exists. Skipping duplicate seed.');
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
