
import { test, expect } from '@playwright/test';

test.describe('Resumen del Dashboard y balances', () => {

  test.beforeEach(async ({ page }) => {
    // Simular que no hay una sesion iniciada
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'No autenticado' }),
      });
    });

    // Simular inicio de sesion
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 1,
            name: 'Usuario de prueba',
            email: 'usuario@prueba.com',
          },
        }),
      });
    });

    // Simular categorias
    await page.route('**/api/categories', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          categories: [
            { id: 1, name: 'Alimentacion', type: 'expense' },
            { id: 2, name: 'Salario', type: 'income' },
          ],
        }),
      });
    });

    // Simular movimientos iniciales
    await page.route('**/api/transactions', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ transactions: [] }),
        });
      }
    });

    // Simular dos cuentas
    await page.route('**/api/accounts', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accounts: [
            {
              id: 1,
              name: 'Cuenta principal',
              accountType: 'debit',
              balance: 5000,
            },
            {
              id: 2,
              name: 'Ahorros',
              accountType: 'savings',
              balance: 2500,
            },
          ],
        }),
      });
    });

    // Simular subcategorias
    await page.route('**/api/subcategories', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          subcategories: [
            { id: 1, categoryId: 1, name: 'Despensa' },
            { id: 2, categoryId: 2, name: 'Sueldo' },
          ],
        }),
      });
    });
  });

  async function iniciarSesion(page) {
    await page.goto('/login');

    await page.locator('#email').fill('usuario@prueba.com');
    await page.locator('#password').fill('ClavePrueba123');

    await page.getByRole('button', { name: /Iniciar sesi/ }).click();

    await expect(
      page.getByRole('heading', { name: 'Tu dinero, en orden.' })
    ).toBeVisible();
  }

  test('muestra los tres indicadores del resumen', async ({ page }) => {
    await iniciarSesion(page);

    await expect(
      page.getByText('Total de gastos registrados')
    ).toBeVisible();

    await expect(
      page.getByText('Número de movimientos')
    ).toBeVisible();

    await expect(
      page.getByText('Saldo disponible')
    ).toBeVisible();
  });

  test('calcula correctamente el total de gastos', async ({ page }) => {
    await page.route('**/api/transactions', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            transactions: [
              { id: 1, type: 'expense', amount: 500, date: '2026-11-30' },
              { id: 2, type: 'expense', amount: 300, date: '2026-11-29' },
              { id: 3, type: 'income', amount: 2000, date: '2026-11-28' },
            ],
          }),
        });
      }
    });

    await iniciarSesion(page);

    await expect(
      page.locator('.summary-card').nth(0).locator('strong')
    ).toHaveText('$800.00');
  });

  test('cuenta ingresos y gastos en el numero de movimientos', async ({ page }) => {
    await page.route('**/api/transactions', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            transactions: [
              { id: 1, type: 'expense', amount: 500, date: '2026-11-30' },
              { id: 2, type: 'income', amount: 2000, date: '2026-11-29' },
              { id: 3, type: 'expense', amount: 300, date: '2026-11-28' },
            ],
          }),
        });
      }
    });

    await iniciarSesion(page);

    await expect(
      page.locator('.summary-card').nth(1).locator('strong')
    ).toHaveText('3');
  });

  test('suma los saldos de todas las cuentas', async ({ page }) => {
    await iniciarSesion(page);

    await expect(
      page.locator('.summary-card').nth(2).locator('strong')
    ).toHaveText('$7,500.00');
  });

  test('actualiza el saldo y los gastos al registrar un gasto', async ({ page }) => {
    await page.route('**/api/transactions', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ transactions: [] }),
        });
        return;
      }

      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();

        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            transaction: {
              id: 10,
              ...body,
              accountId: 1,
              accountName: 'Cuenta principal',
              categoryName: 'Alimentacion',
              subcategoryName: 'Despensa',
            },
            balance: 4500,
          }),
        });
      }
    });

    await iniciarSesion(page);

    await page.locator('#movement-account').selectOption('1');
    await page.locator('#expense-name').fill('Compra de despensa');
    await page.locator('#expense-category').selectOption('1');
    await page.locator('#movement-subcategory').selectOption('1');
    await page.locator('#expense-amount').fill('500');

    await page.getByRole('button', { name: 'Guardar movimiento' }).click();

    await expect(
      page.locator('.summary-card').nth(0).locator('strong')
    ).toHaveText('$500.00');

    await expect(
      page.locator('.summary-card').nth(1).locator('strong')
    ).toHaveText('1');

    await expect(
      page.locator('.summary-card').nth(2).locator('strong')
    ).toHaveText('$7,000.00');
  });

  test('actualiza el saldo al registrar un ingreso', async ({ page }) => {
    await page.route('**/api/transactions', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ transactions: [] }),
        });
        return;
      }

      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();

        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            transaction: {
              id: 11,
              ...body,
              accountId: 1,
              accountName: 'Cuenta principal',
              categoryName: 'Salario',
              subcategoryName: 'Sueldo',
            },
            balance: 6000,
          }),
        });
      }
    });

    await iniciarSesion(page);

    await page.locator('#movement-type').selectOption('income');
    await page.locator('#movement-account').selectOption('1');
    await page.locator('#expense-name').fill('Pago de sueldo');
    await page.locator('#expense-category').selectOption('2');
    await page.locator('#movement-subcategory').selectOption('2');
    await page.locator('#expense-amount').fill('1000');

    await page.getByRole('button', { name: 'Guardar movimiento' }).click();

    await expect(
      page.locator('.summary-card').nth(0).locator('strong')
    ).toHaveText('$0.00');

    await expect(
      page.locator('.summary-card').nth(1).locator('strong')
    ).toHaveText('1');

    await expect(
      page.locator('.summary-card').nth(2).locator('strong')
    ).toHaveText('$8,500.00');
  });

});
