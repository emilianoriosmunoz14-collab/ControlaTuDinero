
import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('flujo completo con backend y MySQL reales', async ({
  page,
  baseURL
}) => {
  // Ejecutar exclusivamente en CI o en un entorno local de pruebas.
  test.skip(
    process.env.CI !== 'true' &&
    process.env.E2E_REAL !== '1',
    'Requiere entorno aislado de pruebas'
  );

  expect(new URL(baseURL).hostname).toBe('localhost');

  const email = `e2e-${randomUUID()}@example.com`;
  const password = `Aa1!${randomUUID()}`;

  const register = await page.request.post(
    '/api/auth/register',
    {
      data: {
        name: 'Prueba E2E',
        email,
        password
      }
    }
  );

  expect(register.status()).toBe(201);

  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);

  await page.getByRole('button', {
    name: /Iniciar sesión/
  }).click();

  await expect(
    page.getByRole('heading', {
      name: 'Registrar un movimiento'
    })
  ).toBeVisible();

  const accountResponse = await page.request.post(
    '/api/accounts',
    {
      data: {
        name: 'Tanda E2E',
        accountType: 'informal',
        openingBalance: '500.00'
      }
    }
  );

  expect(accountResponse.status()).toBe(201);
  const { account } = await accountResponse.json();

  const categoryResponse = await page.request.get(
    '/api/categories'
  );

  expect(categoryResponse.status()).toBe(200);

  const { categories } = await categoryResponse.json();
  const category = categories.find(
    c => c.type === 'expense'
  );

  expect(category).toBeDefined();

  const subcategoryResponse = await page.request.post(
    '/api/subcategories',
    {
      data: {
        categoryId: category.id,
        name: 'Oxxo E2E'
      }
    }
  );

  expect(subcategoryResponse.status()).toBe(201);

  const { subcategory } =
    await subcategoryResponse.json();

  await page.goto('/gasto');

  await page.locator('#movement-type')
    .selectOption('expense');

  await page.locator('#movement-account')
    .selectOption(String(account.id));

  await page.locator('#expense-name')
    .fill('Compra E2E');

  await page.locator('#expense-category')
    .selectOption(String(category.id));

  await page.locator('#movement-subcategory')
    .selectOption(String(subcategory.id));

  await page.locator('#expense-amount')
    .fill('250');

  await page.locator('#expense-date')
    .fill('2026-12-01');

  await page.getByRole('button', {
    name: 'Guardar movimiento'
  }).click();

  await expect(
    page.getByText(/Gasto registrado!/)
  ).toBeVisible();

  const result = await page.request.get(
    `/api/accounts/${account.id}`
  );

  expect(result.status()).toBe(200);

  const updated = await result.json();

  expect(updated.account.balance).toBe('250.00');

  await page.reload();

  await expect(
    page.getByText('Compra E2E')
  ).toBeVisible();

  await page.goto('/historial');

  await expect(
    page.getByText('Compra E2E')
  ).toBeVisible();

  await page.getByLabel('Subcategoría', {
    exact: true
  }).selectOption(String(subcategory.id));

  await expect(
    page.getByText('Compra E2E')
  ).toBeVisible();
});
