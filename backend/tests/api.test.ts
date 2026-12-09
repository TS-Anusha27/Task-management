import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const app = createApp();

let userAToken = '';
let userBToken = '';
let createdTaskId = '';

const uniqueSuffix = Date.now();
const userAEmail = `test-a-${uniqueSuffix}@cadence.local`;
const userBEmail = `test-b-${uniqueSuffix}@cadence.local`;

before(async () => {
  await prisma.$connect();
});

after(async () => {
  await prisma.user.deleteMany({
    where: {
      email: { in: [userAEmail, userBEmail] },
    },
  });
  await prisma.$disconnect();
});

test('Health check responds with ok', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('Auth registration, duplicate check, login, and protected profile', async () => {
  // Unauthenticated access should be blocked
  const unauthRes = await request(app).get('/api/tasks');
  assert.equal(unauthRes.status, 401);

  // Register User A
  const regA = await request(app).post('/api/auth/register').send({
    name: 'Tester Alpha',
    email: userAEmail,
    password: 'Password123!',
  });
  assert.equal(regA.status, 201);
  assert.ok(regA.body.token);
  assert.equal(regA.body.user.email, userAEmail);
  userAToken = regA.body.token;

  // Duplicate email rejected with 409
  const dupRes = await request(app).post('/api/auth/register').send({
    name: 'Tester Alpha Dup',
    email: userAEmail,
    password: 'Password123!',
  });
  assert.equal(dupRes.status, 409);

  // Login User A
  const loginRes = await request(app).post('/api/auth/login').send({
    email: userAEmail,
    password: 'Password123!',
  });
  assert.equal(loginRes.status, 200);
  assert.ok(loginRes.body.token);

  // Wrong password rejected
  const badLogin = await request(app).post('/api/auth/login').send({
    email: userAEmail,
    password: 'WrongPassword!',
  });
  assert.equal(badLogin.status, 401);

  // Profile endpoint returns authenticated user
  const profileRes = await request(app)
    .get('/api/auth/profile')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(profileRes.status, 200);
  assert.equal(profileRes.body.user.email, userAEmail);

  // Register User B for cross-user authorization checks
  const regB = await request(app).post('/api/auth/register').send({
    name: 'Tester Beta',
    email: userBEmail,
    password: 'Password123!',
  });
  assert.equal(regB.status, 201);
  userBToken = regB.body.token;
});

test('Task CRUD, filtering, stats calculation, and cross-user isolation', async () => {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  // Create task 1 (upcoming with startDate)
  const startIso = new Date().toISOString();
  const createRes = await request(app)
    .post('/api/tasks')
    .set('Authorization', `Bearer ${userAToken}`)
    .send({
      title: 'Build Integration Tests',
      description: 'Verify every API endpoint and ownership guard.',
      category: 'Engineering',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      startDate: startIso,
      dueDate: tomorrow,
      tags: ['api', 'testing'],
    });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.task.title, 'Build Integration Tests');
  assert.deepEqual(createRes.body.task.tags, ['api', 'testing']);
  assert.equal(createRes.body.task.isOverdue, false);
  assert.ok(createRes.body.task.startDate);
  createdTaskId = createRes.body.task.id;

  // Create task 2 (overdue)
  const overdueRes = await request(app)
    .post('/api/tasks')
    .set('Authorization', `Bearer ${userAToken}`)
    .send({
      title: 'Overdue Architecture Spec',
      description: 'Should be flagged overdue automatically.',
      category: 'Product',
      priority: 'MEDIUM',
      status: 'TODO',
      dueDate: yesterday,
      tags: ['spec'],
    });
  assert.equal(overdueRes.status, 201);
  assert.equal(overdueRes.body.task.isOverdue, true);

  // Cross-user isolation: User B cannot read, update, or delete User A's task
  const bRead = await request(app)
    .get(`/api/tasks/${createdTaskId}`)
    .set('Authorization', `Bearer ${userBToken}`);
  assert.equal(bRead.status, 403);

  const bUpdate = await request(app)
    .patch(`/api/tasks/${createdTaskId}`)
    .set('Authorization', `Bearer ${userBToken}`)
    .send({ title: 'Hacked Title' });
  assert.equal(bUpdate.status, 403);

  const bDelete = await request(app)
    .delete(`/api/tasks/${createdTaskId}`)
    .set('Authorization', `Bearer ${userBToken}`);
  assert.equal(bDelete.status, 403);

  // User A search & filter
  const searchRes = await request(app)
    .get('/api/tasks?search=Integration&priority=HIGH')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.body.tasks.length, 1);

  // Update status to COMPLETED
  const statusRes = await request(app)
    .patch(`/api/tasks/${createdTaskId}/status`)
    .set('Authorization', `Bearer ${userAToken}`)
    .send({ status: 'COMPLETED' });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.body.task.status, 'COMPLETED');
  assert.ok(statusRes.body.task.completedAt);

  // Verify dashboard stats reflect actual database records
  const statsRes = await request(app)
    .get('/api/tasks/stats')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(statsRes.status, 200);
  assert.equal(statsRes.body.stats.total, 2);
  assert.equal(statsRes.body.stats.completed, 1);
  assert.equal(statsRes.body.stats.pending, 1);
  assert.equal(statsRes.body.stats.overdue, 1);
  assert.equal(statsRes.body.stats.completionRate, 50);

  // Edit task title & tags without sending startDate -> must preserve existing startDate
  const editRes = await request(app)
    .put(`/api/tasks/${createdTaskId}`)
    .set('Authorization', `Bearer ${userAToken}`)
    .send({
      title: 'Build Complete Integration Tests',
      tags: ['api', 'testing', 'verified'],
    });
  assert.equal(editRes.status, 200);
  assert.equal(editRes.body.task.title, 'Build Complete Integration Tests');
  assert.equal(editRes.body.task.tags.length, 3);
  assert.ok(editRes.body.task.startDate, 'startDate should be preserved on partial update');

  // Update profile name
  const profilePatch = await request(app)
    .patch('/api/auth/profile')
    .set('Authorization', `Bearer ${userAToken}`)
    .send({ name: 'Tester Alpha Updated' });
  assert.equal(profilePatch.status, 200);
  assert.equal(profilePatch.body.user.name, 'Tester Alpha Updated');

  // Delete task
  const delRes = await request(app)
    .delete(`/api/tasks/${createdTaskId}`)
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(delRes.status, 200);

  // Confirm deleted
  const getAfterDel = await request(app)
    .get(`/api/tasks/${createdTaskId}`)
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(getAfterDel.status, 404);
});

