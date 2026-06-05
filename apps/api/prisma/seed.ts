import { PrismaClient } from '@prisma/client';
import { seedDefaults, ensureAdminUser, seedOfficialRecipes } from '../src/seed/default-data';

const prisma = new PrismaClient();

async function main() {
  await ensureAdminUser(prisma as any);

  const users = await prisma.user.findMany({ where: { role: 'USER' } });
  for (const user of users) {
    await seedDefaults(prisma as any, user.id);
  }
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
