import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const sqlitePath = path.resolve(process.cwd(), 'prisma', 'dev.db');

interface SqliteUserRow {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: number | string;
  updatedAt: number | string;
}

interface SqliteTaskRow {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  startDate: number | string | null;
  dueDate: number | string;
  tags: string;
  position: number;
  completedAt: number | string | null;
  createdAt: number | string;
  updatedAt: number | string;
}

function toDate(val: number | string): Date {
  return typeof val === 'number' ? new Date(val) : new Date(val);
}

async function main() {
  const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
  const users = sqlite.prepare('SELECT * FROM User').all() as unknown as SqliteUserRow[];
  const tasks = sqlite.prepare('SELECT * FROM Task').all() as unknown as SqliteTaskRow[];

  console.log(`Found ${users.length} users and ${tasks.length} tasks in ${sqlitePath}.`);

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        passwordHash: user.passwordHash,
      },
      create: {
        id: user.id,
        name: user.name,
        email: user.email,
        passwordHash: user.passwordHash,
        createdAt: toDate(user.createdAt),
        updatedAt: toDate(user.updatedAt),
      },
    });
  }

  for (const task of tasks) {
    await prisma.task.upsert({
      where: { id: task.id },
      update: {
        title: task.title,
        description: task.description,
        category: task.category,
        priority: task.priority,
        status: task.status,
        startDate: task.startDate ? toDate(task.startDate) : null,
        dueDate: toDate(task.dueDate),
        tags: task.tags,
        position: task.position,
        completedAt: task.completedAt ? toDate(task.completedAt) : null,
      },
      create: {
        id: task.id,
        userId: task.userId,
        title: task.title,
        description: task.description,
        category: task.category,
        priority: task.priority,
        status: task.status,
        startDate: task.startDate ? toDate(task.startDate) : null,
        dueDate: toDate(task.dueDate),
        tags: task.tags,
        position: task.position,
        completedAt: task.completedAt ? toDate(task.completedAt) : null,
        createdAt: toDate(task.createdAt),
        updatedAt: toDate(task.updatedAt),
      },
    });
  }

  sqlite.close();
  console.log('SQLite -> PostgreSQL migration completed successfully.');
}

main()
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

