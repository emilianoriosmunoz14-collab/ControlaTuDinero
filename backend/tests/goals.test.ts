import { afterAll as after, beforeAll as before, test } from 'vitest';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { type RowDataPacket } from 'mysql2';
import { app } from '../src/app.js';
import { pool } from '../src/db/pool.js';

// Contraseñas generadas en cada ejecución: no hay credenciales escritas en el código.
const randomPassword = () => `Aa1!${randomBytes(12).toString('hex')}`;
const createdUsers: number[] = [];

interface TestUser { id: number; cookie: string; accountId: number }
let a: TestUser;
let b: TestUser;

// La cookie se obtiene iniciando sesión por la API; la prueba no fabrica tokens.
async function createUser(): Promise<TestUser> {
  const email = `goals-${randomUUID()}@example.com`;
  const password = randomPassword();
  const reg = await request(app).post('/api/auth/register').send({ name: 'Prueba Metas', email, password });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  createdUsers.push(reg.body.user.id);
  const login = await request(app).post('/api/auth/login').send({ email, password });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  const cookie = (login.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
  const account = await request(app).post('/api/accounts').set('Cookie', cookie)
    .send({ name: 'Ahorro', accountType: 'savings', openingBalance: '1000.00' });
  assert.equal(account.status, 201, JSON.stringify(account.body));
  return { id: reg.body.user.id, cookie, accountId: account.body.account.id };
}

const newGoal = (user: TestUser, extra: object = {}) =>
  request(app).post('/api/goals').set('Cookie', user.cookie)
    .send({ name: 'Viaje', targetAmount: '1000.00', accountId: user.accountId, ...extra });
const contribute = (user: TestUser, goalId: number, amount: string | number) =>
  request(app).post(`/api/goals/${goalId}/contributions`).set('Cookie', user.cookie).send({ amount });

before(async () => {
  const [rows] = await pool.query<(RowDataPacket & { db: string })[]>('SELECT DATABASE() AS db');
  if (rows[0]?.db !== 'controlatudinero_test') throw new Error('Solo base de pruebas');
  a = await createUser();
  b = await createUser();
});
after(async () => {
  for (const id of createdUsers) {
    await pool.execute('DELETE FROM savings_goals WHERE user_id = ?', [id]);
    await pool.execute('DELETE FROM transactions WHERE user_id = ?', [id]);
    await pool.execute('DELETE FROM subcategories WHERE user_id = ?', [id]);
    await pool.execute('DELETE FROM accounts WHERE user_id = ?', [id]);
    await pool.execute('DELETE FROM sessions WHERE user_id = ?', [id]);
    await pool.execute('DELETE FROM users WHERE id = ?', [id]);
  }
  await pool.end();
});

// ---------- Permisos ----------
test('todas las rutas de metas exigen sesión (401)', async () => {
  assert.equal((await request(app).get('/api/goals')).status, 401);
  assert.equal((await request(app).post('/api/goals').send({})).status, 401);
  assert.equal((await request(app).get('/api/goals/1')).status, 401);
  assert.equal((await request(app).post('/api/goals/1/contributions').send({ amount: '10' })).status, 401);
});

// ---------- Crear meta ----------
test('crear meta vinculada a una cuenta propia: ahorro en cero y progreso 0 %', async () => {
  const res = await newGoal(a, { name: 'Laptop', targetAmount: '2500.50', targetDate: '2027-06-30' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.deepEqual(res.body.goal, {
    id: res.body.goal.id, name: 'Laptop', targetAmount: '2500.50', savedAmount: '0.00',
    remainingAmount: '2500.50', progressPercent: 0, completed: false,
    targetDate: '2027-06-30', accountId: a.accountId, accountName: 'Ahorro',
  });
});

test('la fecha es opcional', async () => {
  const res = await newGoal(a, { name: 'Sin fecha' });
  assert.equal(res.status, 201);
  assert.equal(res.body.goal.targetDate, null);
});

test('el body no puede fijar el ahorro inicial ni el dueño', async () => {
  const res = await newGoal(a, { name: 'Intento', savedAmount: '900', saved_amount: '900', userId: b.id });
  assert.equal(res.status, 201);
  assert.equal(res.body.goal.savedAmount, '0.00');
  const mine = await request(app).get('/api/goals').set('Cookie', a.cookie);
  assert.ok(mine.body.goals.some((g: { id: number }) => g.id === res.body.goal.id));
  const theirs = await request(app).get('/api/goals').set('Cookie', b.cookie);
  assert.ok(!theirs.body.goals.some((g: { id: number }) => g.id === res.body.goal.id));
});

test('rechaza datos inválidos al crear (400)', async () => {
  const bodies = [
    { name: '' },
    { name: undefined },
    { targetAmount: '0' },
    { targetAmount: '-100' },
    { targetAmount: 'abc' },
    { targetAmount: '10.999' },
    { targetAmount: undefined },
    { targetDate: '2027-02-30' },
    { targetDate: '30/06/2027' },
    { accountId: undefined },
    { accountId: 'abc' },
  ];
  for (const extra of bodies) {
    const res = await newGoal(a, extra);
    assert.equal(res.status, 400, JSON.stringify(extra));
  }
});

test('no se puede vincular una meta a la cuenta de otra persona (404) ni a una inexistente', async () => {
  const before = (await request(app).get('/api/goals').set('Cookie', a.cookie)).body.goals.length;
  assert.equal((await newGoal(a, { accountId: b.accountId })).status, 404);
  assert.equal((await newGoal(a, { accountId: 999999999 })).status, 404);
  const after = (await request(app).get('/api/goals').set('Cookie', a.cookie)).body.goals.length;
  assert.equal(after, before, 'no debe crearse ninguna meta');
});

// ---------- Consultar ----------
test('una meta ajena responde 404 al consultarla y no sale en el listado', async () => {
  const goal = (await newGoal(a, { name: 'Privada' })).body.goal;
  assert.equal((await request(app).get(`/api/goals/${goal.id}`).set('Cookie', a.cookie)).status, 200);
  assert.equal((await request(app).get(`/api/goals/${goal.id}`).set('Cookie', b.cookie)).status, 404);
  const listB = await request(app).get('/api/goals').set('Cookie', b.cookie);
  assert.ok(!listB.body.goals.some((g: { id: number }) => g.id === goal.id));
  assert.equal((await request(app).get('/api/goals/abc').set('Cookie', a.cookie)).status, 400);
});

// ---------- Aportes ----------
test('aportes: se acumulan y el progreso se recalcula', async () => {
  const goal = (await newGoal(a, { name: 'Bici', targetAmount: '200.00' })).body.goal;
  const first = await contribute(a, goal.id, '50.00');
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.equal(first.body.goal.savedAmount, '50.00');
  assert.equal(first.body.goal.remainingAmount, '150.00');
  assert.equal(first.body.goal.progressPercent, 25);
  const second = await contribute(a, goal.id, 25.5);
  assert.equal(second.body.goal.savedAmount, '75.50');
  assert.equal(second.body.goal.completed, false);
});

test('un aporte que supera lo pendiente se rechaza y no cambia nada (400)', async () => {
  const goal = (await newGoal(a, { name: 'Curso', targetAmount: '100.00' })).body.goal;
  assert.equal((await contribute(a, goal.id, '60')).status, 200);
  assert.equal((await contribute(a, goal.id, '40.01')).status, 400);
  const now = await request(app).get(`/api/goals/${goal.id}`).set('Cookie', a.cookie);
  assert.equal(now.body.goal.savedAmount, '60.00');
});

test('el aporte exacto completa la meta y ya no admite más', async () => {
  const goal = (await newGoal(a, { name: 'Regalo', targetAmount: '80.00' })).body.goal;
  const done = await contribute(a, goal.id, '80.00');
  assert.equal(done.status, 200);
  assert.equal(done.body.goal.completed, true);
  assert.equal(done.body.goal.progressPercent, 100);
  assert.equal(done.body.goal.remainingAmount, '0.00');
  assert.equal((await contribute(a, goal.id, '0.01')).status, 400);
});

test('aportes inválidos: cero, negativo, texto o más de 2 decimales (400)', async () => {
  const goal = (await newGoal(a, { name: 'Validar', targetAmount: '100.00' })).body.goal;
  for (const amount of ['0', '-5', 'abc', '', '1.999', 0, -1]) {
    assert.equal((await contribute(a, goal.id, amount)).status, 400, `amount=${JSON.stringify(amount)}`);
  }
  assert.equal((await request(app).post(`/api/goals/${goal.id}/contributions`).set('Cookie', a.cookie)
    .send({})).status, 400);
  assert.equal((await contribute(a, 0 as number, '10')).status, 400);
});

test('no se puede aportar a la meta de otra persona (404) y no cambia', async () => {
  const goal = (await newGoal(a, { name: 'Ajena', targetAmount: '100.00' })).body.goal;
  assert.equal((await contribute(b, goal.id, '10')).status, 404);
  assert.equal((await contribute(b, 999999999, '10')).status, 404);
  const now = await request(app).get(`/api/goals/${goal.id}`).set('Cookie', a.cookie);
  assert.equal(now.body.goal.savedAmount, '0.00');
});

test('los aportes no cambian el saldo de la cuenta ni crean movimientos', async () => {
  const goal = (await newGoal(a, { name: 'Sin efecto', targetAmount: '300.00' })).body.goal;
  const txBefore = await request(app).get('/api/transactions').set('Cookie', a.cookie);
  await contribute(a, goal.id, '120.00');
  const account = await request(app).get(`/api/accounts/${a.accountId}`).set('Cookie', a.cookie);
  assert.equal(account.body.account.balance, '1000.00');
  const txAfter = await request(app).get('/api/transactions').set('Cookie', a.cookie);
  assert.equal(txAfter.body.transactions.length, txBefore.body.transactions.length);
});

test('aportes simultáneos nunca superan el objetivo', async () => {
  const goal = (await newGoal(a, { name: 'Concurrencia', targetAmount: '100.00' })).body.goal;
  const results = await Promise.all(Array.from({ length: 8 }, () => contribute(a, goal.id, '30.00')));
  const accepted = results.filter(r => r.status === 200).length;
  assert.equal(accepted, 3, 'solo caben 3 aportes de 30 en una meta de 100');
  const now = await request(app).get(`/api/goals/${goal.id}`).set('Cookie', a.cookie);
  assert.equal(now.body.goal.savedAmount, '90.00');
});

test('una cuenta con metas no se puede eliminar (409)', async () => {
  const res = await request(app).delete(`/api/accounts/${a.accountId}`).set('Cookie', a.cookie);
  assert.equal(res.status, 409);
}); 