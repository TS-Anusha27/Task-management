import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { prisma } from '../server/lib/prisma.js';
import healthHandler from '../api/health.js';
import demoSeedHandler from '../api/auth/demo-seed.js';
import loginHandler from '../api/auth/login.js';
import tasksHandler from '../api/tasks/index.js';
import taskItemHandler from '../api/tasks/[id].js';
import taskStatusHandler from '../api/tasks/[id]/status.js';
import taskStatsHandler from '../api/tasks/stats.js';

const app = createApp();

let userAToken = '';
let userBToken = '';
let createdTaskId = '';

const uniqueSuffix = Date.now();
const userAEmail = `test-a-${uniqueSuffix}@cadence.local`;
const userBEmail = `test-b-${uniqueSuffix}@cadence.local`;

function createMockVercelRes() {
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: undefined as any,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    setHeader(name: string, value: string) {
      this.headers[name] = value;
      return this;
    },
    end() {
      return this;
    },
  };
  return res;
}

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

test('Health check responds with ok on Express and Vercel handler', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.database, 'connected');
  assert.equal(res.body.schemaReady, true);

  const vRes = createMockVercelRes();
  await healthHandler(
    { method: 'GET', headers: {}, query: {} } as any,
    vRes as any
  );
  assert.equal(vRes.statusCode, 200);
  assert.equal(vRes.body.status, 'ok');
  assert.equal(vRes.body.database, 'connected');
});

test('Auth registration, duplicate check, login, and protected profile', async () => {
  const unauthRes = await request(app).get('/api/tasks');
  assert.equal(unauthRes.status, 401);

  const regA = await request(app).post('/api/auth/register').send({
    name: 'Tester Alpha',
    email: userAEmail,
    password: 'Password123!',
  });
  assert.equal(regA.status, 201);
  assert.ok(regA.body.token);
  assert.equal(regA.body.user.email, userAEmail);
  userAToken = regA.body.token;

  const dupRes = await request(app).post('/api/auth/register').send({
    name: 'Tester Alpha Dup',
    email: userAEmail,
    password: 'Password123!',
  });
  assert.equal(dupRes.status, 409);

  const loginRes = await request(app).post('/api/auth/login').send({
    email: userAEmail,
    password: 'Password123!',
  });
  assert.equal(loginRes.status, 200);
  assert.ok(loginRes.body.token);

  const badLogin = await request(app).post('/api/auth/login').send({
    email: userAEmail,
    password: 'WrongPassword!',
  });
  assert.equal(badLogin.status, 401);

  const profileRes = await request(app)
    .get('/api/auth/profile')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(profileRes.status, 200);
  assert.equal(profileRes.body.user.email, userAEmail);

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

  const searchRes = await request(app)
    .get('/api/tasks?search=Integration&priority=HIGH')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.body.tasks.length, 1);

  const statusRes = await request(app)
    .patch(`/api/tasks/${createdTaskId}/status`)
    .set('Authorization', `Bearer ${userAToken}`)
    .send({ status: 'COMPLETED' });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.body.task.status, 'COMPLETED');
  assert.ok(statusRes.body.task.completedAt);

  const statsRes = await request(app)
    .get('/api/tasks/stats')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(statsRes.status, 200);
  assert.equal(statsRes.body.stats.total, 2);
  assert.equal(statsRes.body.stats.completed, 1);
  assert.equal(statsRes.body.stats.pending, 1);
  assert.equal(statsRes.body.stats.overdue, 1);
  assert.equal(statsRes.body.stats.completionRate, 50);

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

  const profilePatch = await request(app)
    .patch('/api/auth/profile')
    .set('Authorization', `Bearer ${userAToken}`)
    .send({ name: 'Tester Alpha Updated' });
  assert.equal(profilePatch.status, 200);
  assert.equal(profilePatch.body.user.name, 'Tester Alpha Updated');

  const delRes = await request(app)
    .delete(`/api/tasks/${createdTaskId}`)
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(delRes.status, 200);

  const getAfterDel = await request(app)
    .get(`/api/tasks/${createdTaskId}`)
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(getAfterDel.status, 404);
});

test('Vercel serverless handlers execute login, tasks, status, stats, and delete', async () => {
  const loginRes = createMockVercelRes();
  await loginHandler(
    {
      method: 'POST',
      headers: {},
      query: {},
      body: { email: userAEmail, password: 'Password123!' },
    } as any,
    loginRes as any
  );
  assert.equal(loginRes.statusCode, 200);
  const token = loginRes.body.token;
  assert.ok(token);

  const createRes = createMockVercelRes();
  await tasksHandler(
    {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      query: {},
      body: {
        title: 'Vercel Handler Task',
        category: 'Engineering',
        priority: 'HIGH',
        dueDate: new Date(Date.now() + 86400000).toISOString(),
        tags: ['vercel'],
      },
    } as any,
    createRes as any
  );
  assert.equal(createRes.statusCode, 201);
  const id = createRes.body.task.id;

  const statusRes = createMockVercelRes();
  await taskStatusHandler(
    {
      method: 'PATCH',
      headers: { authorization: `Bearer ${token}` },
      query: { id },
      body: { status: 'COMPLETED' },
    } as any,
    statusRes as any
  );
  assert.equal(statusRes.statusCode, 200);
  assert.equal(statusRes.body.task.status, 'COMPLETED');

  const statsRes = createMockVercelRes();
  await taskStatsHandler(
    {
      method: 'GET',
      headers: { authorization: `Bearer ${token}` },
      query: {},
    } as any,
    statsRes as any
  );
  assert.equal(statsRes.statusCode, 200);
  assert.ok(statsRes.body.stats.total >= 1);

  const delRes = createMockVercelRes();
  await taskItemHandler(
    {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
      query: { id },
    } as any,
    delRes as any
  );
  assert.equal(delRes.statusCode, 200);

  const seedRes = createMockVercelRes();
  await demoSeedHandler(
    { method: 'POST', headers: {}, query: {} } as any,
    seedRes as any
  );
  assert.equal(seedRes.statusCode, 200);
  assert.equal(seedRes.body.ok, true);
});

