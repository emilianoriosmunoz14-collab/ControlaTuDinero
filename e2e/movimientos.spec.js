
import { test, expect } from '@playwright/test';

test.describe('Administracion de movimientos', () => {

  test.beforeEach(async ({ page }) => {
    // Simular que no hay una sesion iniciada
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'No autenticado',
        }),
      });
    });

    // Simular inicio de sesion exitoso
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
            {
              id: 1,
              name: 'Alimentacion',
              type: 'expense',
            },
            {
              id: 2,
              name: 'Salario',
              type: 'income',
            },
          ],
        }),
      });
    });

    // Simular movimientos existentes
    await page.route('**/api/transactions', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            transactions: [],
          }),
        });
      }
    });

    // Simular cuentas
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
            {
              id: 1,
              categoryId: 1,
              name: 'Despensa',
            },
            {
              id: 2,
              categoryId: 2,
              name: 'Sueldo',
            },
          ],
        }),
      });
    });
  });

  test('muestra el formulario de movimientos', async ({ page }) => {
    await page.goto('/login');

    await page.locator('#email').fill('usuario@prueba.com');
    await page.locator('#password').fill('ClavePrueba123');

    await page.getByRole('button', { name: /Iniciar sesión/ }).click();

    await expect(
      page.getByRole('heading', { name: 'Registrar un movimiento' })
    ).toBeVisible();

    await expect(page.locator('#movement-type')).toBeVisible();
    await expect(page.locator('#movement-account')).toBeVisible();
    await expect(page.locator('#expense-name')).toBeVisible();
    await expect(page.locator('#expense-category')).toBeVisible();
    await expect(page.locator('#expense-amount')).toBeVisible();
  });

  test('muestra el mensaje cuando no hay movimientos', async ({ page }) => {
    await page.goto('/login');

    await page.locator('#email').fill('usuario@prueba.com');
    await page.locator('#password').fill('ClavePrueba123');

    await page.getByRole('button', { name: /Iniciar sesión/ }).click();

    await expect(
      page.getByText('Aún no hay movimientos')
    ).toBeVisible();
  });

  test('valida los campos obligatorios', async ({ page }) => {
    await page.goto('/login');

    await page.locator('#email').fill('usuario@prueba.com');
    await page.locator('#password').fill('ClavePrueba123');

    await page.getByRole('button', { name: /Iniciar sesión/ }).click();

    // Desactivar la validacion HTML para probar la validacion de React
    await page.locator('#expense-name')
      .locator('xpath=ancestor::form')
      .evaluate((form) => {
        form.noValidate = true;
      });

    await page.locator('#expense-name').fill('Compra de prueba');

    await page.getByRole('button', { name: 'Guardar movimiento' }).click();

    await expect(
      page.getByText('Completa todos los campos para registrar el movimiento.')
    ).toBeVisible();
  });

  test('permite registrar un gasto correctamente', async ({ page }) => {
    await page.route('**/api/transactions', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            transactions: [],
          }),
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

    await page.goto('/login');

    await page.locator('#email').fill('usuario@prueba.com');
    await page.locator('#password').fill('ClavePrueba123');

    await page.getByRole('button', { name: /Iniciar sesión/ }).click();

    await page.locator('#movement-account').selectOption('1');
    await page.locator('#expense-name').fill('Compra de despensa');
    await page.locator('#expense-category').selectOption('1');
    await page.locator('#movement-subcategory').selectOption('1');
    await page.locator('#expense-amount').fill('500');

    await page.getByRole('button', { name: 'Guardar movimiento' }).click();

    await expect(
      page.getByText(/Gasto registrado!/)
    ).toBeVisible();

    await expect(
      page.getByText('Compra de despensa')
    ).toBeVisible();

    await expect(
  page.getByText('$4,500.00', { exact: true }).first()
).toBeVisible();

  });

  test('permite cambiar entre gastos e ingresos', async ({ page }) => {
    await page.goto('/login');

    await page.locator('#email').fill('usuario@prueba.com');
    await page.locator('#password').fill('ClavePrueba123');

    await page.getByRole('button', { name: /Iniciar sesión/ }).click();

    await page.locator('#movement-type').selectOption('income');

    await expect(
      page.locator('#expense-category').locator('option').filter({
        hasText: 'Salario',
      })
    ).toHaveCount(1);

    await page.locator('#movement-type').selectOption('expense');

    await expect(
      page.locator('#expense-category').locator('option').filter({
        hasText: 'Alimentacion',
      })
    ).toHaveCount(1);
  });

  test('muestra un error cuando falla el registro de un movimiento', async ({ page }) => {
    await page.route('**/api/transactions', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            transactions: [],
          }),
        });
        return;
      }

      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({
            message: 'No fue posible registrar el movimiento.',
          }),
        });
      }
    });

    await page.goto('/login');

    await page.locator('#email').fill('usuario@prueba.com');
    await page.locator('#password').fill('ClavePrueba123');

    await page.getByRole('button', { name: /Iniciar sesión/ }).click();

    await page.locator('#movement-account').selectOption('1');
    await page.locator('#expense-name').fill('Compra de prueba');
    await page.locator('#expense-category').selectOption('1');
    await page.locator('#movement-subcategory').selectOption('1');
    await page.locator('#expense-amount').fill('200');

    await page.getByRole('button', { name: 'Guardar movimiento' }).click();

    await expect(
      page.getByText('No fue posible registrar el movimiento.')
    ).toBeVisible();
  });

});
