import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function daysFromNow(days: number, hour = 17): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

function daysAgo(days: number, hour = 14): Date {
  return daysFromNow(-days, hour);
}

async function main() {
  const demoEmail = 'alex@cadence.app';
  const existing = await prisma.user.findUnique({ where: { email: demoEmail } });

  if (existing) {
    console.log('Demo user already exists. Skipping duplicate seed.');
    return;
  }

  const passwordHash = await bcrypt.hash('DemoPass123!', 10);

  const user = await prisma.user.create({
    data: {
      name: 'Alex Mercer',
      email: demoEmail,
      passwordHash,
    },
  });

  const sampleTasks = [
    {
      title: 'Finalize Q4 Product Roadmap Presentation',
      description:
        'Align engineering milestones, customer feedback themes, and launch KPIs for executive review.',
      category: 'Product',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      startDate: daysAgo(2, 9),
      dueDate: daysFromNow(1, 16),
      tags: ['roadmap', 'exec-review', 'q4'],
      position: 0,
      createdAt: daysAgo(3, 10),
    },
    {
      title: 'Audit API Rate Limiting & Auth Middleware',
      description:
        'Verify JWT expiration edge cases, token refresh handling, and route-level authorization checks.',
      category: 'Engineering',
      priority: 'HIGH',
      status: 'TODO',
      startDate: daysFromNow(0, 10),
      dueDate: daysFromNow(2, 18),
      tags: ['security', 'backend', 'auth'],
      position: 0,
      createdAt: daysAgo(2, 11),
    },
    {
      title: 'Design System Token Cleanup',
      description:
        'Standardize elevation shadows, lavender accent variables, and dark mode surface contrast ratios.',
      category: 'Design',
      priority: 'MEDIUM',
      status: 'COMPLETED',
      startDate: daysAgo(5, 9),
      dueDate: daysAgo(1, 17),
      tags: ['ui', 'tokens', 'accessibility'],
      position: 0,
      completedAt: daysAgo(1, 15),
      createdAt: daysAgo(5, 9),
    },
    {
      title: 'Prepare Sprint 18 Retrospective Notes',
      description:
        'Collect velocity metrics, blockers, and action items from design and frontend pods.',
      category: 'Operations',
      priority: 'LOW',
      status: 'TODO',
      startDate: null,
      dueDate: daysFromNow(4, 15),
      tags: ['agile', 'team'],
      position: 1,
      createdAt: daysAgo(1, 16),
    },
    {
      title: 'Submit Cloud Infrastructure Cost Forecast',
      description:
        'Review database storage growth and edge CDN bandwidth projections before finance cutoff.',
      category: 'Finance',
      priority: 'HIGH',
      status: 'TODO',
      startDate: daysAgo(4, 9),
      dueDate: daysAgo(1, 12),
      tags: ['budget', 'infra', 'urgent'],
      position: 2,
      createdAt: daysAgo(4, 9),
    },
    {
      title: 'Implement Real-Time Board Presence',
      description:
        'Connect Socket.IO rooms per authenticated user and verify instant optimistic state updates.',
      category: 'Engineering',
      priority: 'MEDIUM',
      status: 'IN_PROGRESS',
      startDate: daysAgo(1, 10),
      dueDate: daysFromNow(3, 17),
      tags: ['websockets', 'realtime'],
      position: 1,
      createdAt: daysAgo(1, 10),
    },
    {
      title: 'Customer Onboarding Email Sequence',
      description:
        'Draft 3-part welcome series highlighting keyboard shortcuts, Kanban board, and deadline alerts.',
      category: 'Marketing',
      priority: 'MEDIUM',
      status: 'COMPLETED',
      startDate: daysAgo(6, 11),
      dueDate: daysAgo(2, 17),
      tags: ['growth', 'copywriting'],
      position: 1,
      completedAt: daysAgo(2, 14),
      createdAt: daysAgo(6, 11),
    },
    {
      title: 'Mobile Viewport Usability Walkthrough',
      description:
        'Test navigation drawer, Kanban card drag affordances, and modal spacing on 375px viewports.',
      category: 'Design',
      priority: 'LOW',
      status: 'COMPLETED',
      startDate: daysAgo(3, 10),
      dueDate: daysAgo(0, 10),
      tags: ['mobile', 'qa'],
      position: 2,
      completedAt: daysAgo(0, 9),
      createdAt: daysAgo(3, 10),
    },
    {
      title: 'Schedule User Discovery Interviews',
      description:
        'Reach out to 6 power users to gather feedback on calendar view and priority filtering.',
      category: 'Product',
      priority: 'MEDIUM',
      status: 'TODO',
      startDate: daysFromNow(1, 9),
      dueDate: daysFromNow(6, 17),
      tags: ['research', 'ux'],
      position: 3,
      createdAt: daysAgo(0, 8),
    },
  ];

  for (const item of sampleTasks) {
    await prisma.task.create({
      data: {
        userId: user.id,
        title: item.title,
        description: item.description,
        category: item.category,
        priority: item.priority,
        status: item.status,
        startDate: item.startDate,
        dueDate: item.dueDate,
        tags: JSON.stringify(item.tags),
        position: item.position,
        completedAt: item.completedAt ?? null,
        createdAt: item.createdAt,
      },
    });
  }

  console.log(`Seeded demo account (${demoEmail} / DemoPass123!) with ${sampleTasks.length} tasks.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

