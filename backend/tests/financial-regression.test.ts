
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { randomUUID, randomBytes } from 'node:crypto';
import request from 'supertest';
import { type RowDataPacket } from 'mysql2';

import { app } from '../src/app.js';
import { pool } from '../src/db/pool.js';

interface TestUser {
  id: number;
  cookie: string;
}

const createdUsers: number[] = [];

let a: TestUser;
let b: TestUser;

let expenseCategoryId: number;
let incomeCategoryId: number;

let expenseSubcategoryId: number;
let incomeSubcategoryId: number;

async function createUser(): Promise<TestUser> {
  const email = `regression-${randomUUID()}@example.com`;
  const password = `Aa1!${randomBytes(12).toString('hex')}`;

  const register = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Usuario regresion',
      email,
      password,
    });

  expect(register.status).toBe(201);

  const id = register.body.user.id;
  createdUsers.push(id);

  const login = await request(app)
    .post('/api/auth/login')
    .send({ email, password });

  expect(login.status).toBe(200);

  const cookies = login.headers['set-cookie'] as unknown as string[];

  return {
    id,
    cookie: cookies[0].split(';')[0],
  };
}

async function createAccount(
  user: TestUser,
  balance = '500.00',
): Promise<number> {
  const result = await request(app)
    .post('/api/accounts')
    .set('Cookie', user.cookie)
    .send({
      name: `Cuenta ${randomUUID()}`,
      accountType: 'cash',
      openingBalance: balance,
    });

  expect(result.status).toBe(201);

  return result.body.account.id;
}

async function createSubcategory(
  user: TestUser,
  categoryId: number,
): Promise<number> {
  const result = await request(app)
    .post('/api/subcategories')
    .set('Cookie', user.cookie)
    .send({
      categoryId,
      name: `Subcategoria ${randomUUID()}`,
    });

  expect(result.status).toBe(201);

  return result.body.subcategory.id;
}

async function readBalance(
  user: TestUser,
  accountId: number,
): Promise<string> {
  const result = await request(app)
    .get(`/api/accounts/${accountId}`)
    .set('Cookie', user.cookie);

  expect(result.status).toBe(200);

  return result.body.account.balance;
}

function expense(
  accountId: number,
  amount = '100.00',
) {
  return {
    type: 'expense',
    amount,
    date: '2026-12-10',
    description: 'Gasto de prueba',
    categoryId: expenseCategoryId,
    subcategoryId: expenseSubcategoryId,
    accountId,
  };
}

async function createExpense(accountId: number) {
  const result = await request(app)
    .post('/api/transactions')
    .set('Cookie', a.cookie)
    .send(expense(accountId));

  expect(result.status).toBe(201);

  return result.body.transaction.id as number;
}

beforeAll(async () => {
  const [rows] = await pool.query<
    (RowDataPacket & { db: string })[]
  >('SELECT DATABASE() AS db');

  if (rows[0]?.db !== 'controlatudinero_test') {
    throw new Error(
      'Las pruebas requieren controlatudinero_test',
    );
  }

  a = await createUser();
  b = await createUser();

  const categories = await request(app)
    .get('/api/categories')
    .set('Cookie', a.cookie);

  expect(categories.status).toBe(200);

  expenseCategoryId =
    categories.body.categories.find(
      (item: { type: string }) => item.type === 'expense',
    ).id;

  incomeCategoryId =
    categories.body.categories.find(
      (item: { type: string }) => item.type === 'income',
    ).id;

  expenseSubcategoryId = await createSubcategory(
    a,
    expenseCategoryId,
  );

  incomeSubcategoryId = await createSubcategory(
    a,
    incomeCategoryId,
  );
});

afterAll(async () => {
  try {
    for (const id of createdUsers) {
      await pool.execute(
        'DELETE FROM transactions WHERE user_id = ?',
        [id],
      );

      await pool.execute(
        'DELETE FROM savings_goals WHERE user_id = ?',
        [id],
      );

      await pool.execute(
        'DELETE FROM subcategories WHERE user_id = ?',
        [id],
      );

      await pool.execute(
        'DELETE FROM accounts WHERE user_id = ?',
        [id],
      );

      await pool.execute(
        'DELETE FROM sessions WHERE user_id = ?',
        [id],
      );

      await pool.execute(
        'DELETE FROM users WHERE id = ?',
        [id],
      );
    }
  } finally {
    await pool.end();
  }
});

describe('Regresion de movimientos', () => {
  it('eliminar un movimiento ya eliminado devuelve 404', async () => {
    const accountId = await createAccount(a);
    const id = await createExpense(accountId);

    const first = await request(app)
      .delete(`/api/transactions/${id}`)
      .set('Cookie', a.cookie);

    expect(first.status).toBe(200);

    const second = await request(app)
      .delete(`/api/transactions/${id}`)
      .set('Cookie', a.cookie);

    expect(second.status).toBe(404);
    expect(await readBalance(a, accountId)).toBe('500.00');
  });

  it('impide editar o eliminar movimientos ajenos', async () => {
    const accountId = await createAccount(a);
    const id = await createExpense(accountId);

    const deniedDelete = await request(app)
      .delete(`/api/transactions/${id}`)
      .set('Cookie', b.cookie);

    expect(deniedDelete.status).toBe(404);

    const accountB = await createAccount(b);
    const subcategoryB = await createSubcategory(
      b,
      expenseCategoryId,
    );

    const deniedEdit = await request(app)
      .put(`/api/transactions/${id}`)
      .set('Cookie', b.cookie)
      .send({
        ...expense(accountB),
        subcategoryId: subcategoryB,
      });

    expect(deniedEdit.status).toBe(404);

    expect(await readBalance(a, accountId)).toBe('400.00');
    expect(await readBalance(b, accountB)).toBe('500.00');
  });

  it('editar un gasto entre dos cuentas ajusta ambos saldos', async () => {
    const firstAccount = await createAccount(a);
    const secondAccount = await createAccount(a);

    const id = await createExpense(firstAccount);

    const result = await request(app)
      .put(`/api/transactions/${id}`)
      .set('Cookie', a.cookie)
      .send(expense(secondAccount, '150.25'));

    expect(result.status).toBe(200);

    expect(await readBalance(a, firstAccount)).toBe('500.00');
    expect(await readBalance(a, secondAccount)).toBe('349.75');

    expect(result.body.balance).toBe('349.75');
    expect(result.body.transaction).not.toHaveProperty('balance');
  });

  it('una edicion con saldo insuficiente revierte ambos cambios', async () => {
    const firstAccount = await createAccount(a);
    const secondAccount = await createAccount(a, '50.00');

    const id = await createExpense(firstAccount);

    const result = await request(app)
      .put(`/api/transactions/${id}`)
      .set('Cookie', a.cookie)
      .send(expense(secondAccount, '150.00'));

    expect(result.status).toBe(409);

    expect(await readBalance(a, firstAccount)).toBe('400.00');
    expect(await readBalance(a, secondAccount)).toBe('50.00');

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT account_id, amount FROM transactions WHERE id = ?',
      [id],
    );

    expect(rows[0].account_id).toBe(firstAccount);
    expect(rows[0].amount).toBe('100.00');
  });

  it('permite registrar ingresos sin descripcion', async () => {
    const accountId = await createAccount(a);

    const result = await request(app)
      .post('/api/transactions')
      .set('Cookie', a.cookie)
      .send({
        type: 'income',
        amount: '50.00',
        date: '2026-12-10',
        categoryId: incomeCategoryId,
        subcategoryId: incomeSubcategoryId,
        accountId,
      });

    expect(result.status).toBe(201);
    expect(result.body.transaction.description).toBeNull();
    expect(await readBalance(a, accountId)).toBe('550.00');
  });

  it('rechaza gastos sin descripcion', async () => {
    const accountId = await createAccount(a);

    const result = await request(app)
      .post('/api/transactions')
      .set('Cookie', a.cookie)
      .send({
        ...expense(accountId),
        description: '',
      });

    expect(result.status).toBe(400);
    expect(await readBalance(a, accountId)).toBe('500.00');
  });
});

describe('Regresion de cuentas y categorias', () => {
  it('las categorias son generales pero requieren sesion', async () => {
    const first = await request(app)
      .get('/api/categories')
      .set('Cookie', a.cookie);

    const second = await request(app)
      .get('/api/categories')
      .set('Cookie', b.cookie);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    expect(first.body.categories)
      .toEqual(second.body.categories);

    const anonymous = await request(app)
      .get('/api/categories');

    expect(anonymous.status).toBe(401);
  });

  it('impide modificar o eliminar cuentas ajenas', async () => {
    const id = await createAccount(a);

    const updated = await request(app)
      .patch(`/api/accounts/${id}`)
      .set('Cookie', b.cookie)
      .send({ name: 'Cambio no autorizado' });

    expect(updated.status).toBe(404);

    const deleted = await request(app)
      .delete(`/api/accounts/${id}`)
      .set('Cookie', b.cookie);

    expect(deleted.status).toBe(404);

    expect(await readBalance(a, id)).toBe('500.00');
  });

  it('editar una cuenta conserva el saldo y el saldo inicial', async () => {
    const id = await createAccount(a);

    await createExpense(id);

    const updated = await request(app)
      .patch(`/api/accounts/${id}`)
      .set('Cookie', a.cookie)
      .send({
        name: `Cuenta editada ${randomUUID()}`,
        accountType: 'debit',
        balance: '9000.00',
        openingBalance: '9000.00',
      });

    expect(updated.status).toBe(200);

    expect(updated.body.account.balance).toBe('400.00');

    expect(updated.body.account.openingBalance).toBe('500.00');
  });

  it('no permite eliminar cuentas con movimientos', async () => {
    const id = await createAccount(a);

    await createExpense(id);

    const deleted = await request(app)
      .delete(`/api/accounts/${id}`)
      .set('Cookie', a.cookie);

    expect(deleted.status).toBe(409);
    expect(await readBalance(a, id)).toBe('400.00');
  });

  it('rechaza identificadores con formatos invalidos', async () => {
    for (const id of ['1e2', '0x10', '4294967296', '0']) {
      const account = await request(app)
        .get(`/api/accounts/${id}`)
        .set('Cookie', a.cookie);

      expect(account.status).toBe(400);

      const goal = await request(app)
        .get(`/api/goals/${id}`)
        .set('Cookie', a.cookie);

      expect(goal.status).toBe(400);
    }
  });

  it('impide eliminar subcategorias ajenas o en uso', async () => {
    const accountId = await createAccount(a);
    const subcategoryId = await createSubcategory(
      a,
      expenseCategoryId,
    );

    const denied = await request(app)
      .delete(`/api/subcategories/${subcategoryId}`)
      .set('Cookie', b.cookie);

    expect(denied.status).toBe(404);

    const created = await request(app)
      .post('/api/transactions')
      .set('Cookie', a.cookie)
      .send({
        ...expense(accountId),
        subcategoryId,
      });

    expect(created.status).toBe(201);

    const referenced = await request(app)
      .delete(`/api/subcategories/${subcategoryId}`)
      .set('Cookie', a.cookie);

    expect(referenced.status).toBe(409);
  });

  it('rechaza categorias con identificadores invalidos', async () => {
    for (const categoryId of [true, [1], '1e2', 4294967296]) {
      const result = await request(app)
        .post('/api/subcategories')
        .set('Cookie', a.cookie)
        .send({
          categoryId,
          name: 'Subcategoria invalida',
        });

      expect(result.status).toBe(400);
    }
  });
});

describe('Regresion de metas', () => {
  it('rechaza cuentas con identificadores invalidos', async () => {
    for (const accountId of [true, [1], '0x10', 4294967296]) {
      const result = await request(app)
        .post('/api/goals')
        .set('Cookie', a.cookie)
        .send({
          name: 'Meta invalida',
          targetAmount: '500.00',
          accountId,
        });

      expect(result.status).toBe(400);
    }
  });

  it('no permite aportar a metas ajenas', async () => {
    const accountId = await createAccount(a);

    const created = await request(app)
      .post('/api/goals')
      .set('Cookie', a.cookie)
      .send({
        name: 'Meta privada',
        targetAmount: '500.00',
        accountId,
      });

    expect(created.status).toBe(201);

    const id = created.body.goal.id;

    const denied = await request(app)
      .post(`/api/goals/${id}/contributions`)
      .set('Cookie', b.cookie)
      .send({ amount: '100.00' });

    expect(denied.status).toBe(404);

    const result = await request(app)
      .get(`/api/goals/${id}`)
      .set('Cookie', a.cookie);

    expect(result.status).toBe(200);
    expect(result.body.goal.savedAmount).toBe('0.00');

    expect(await readBalance(a, accountId)).toBe('500.00');
  });
});
