
import { test, expect } from '@playwright/test';

test.describe('Administracion de cuentas', () => {

  test.beforeEach(async ({ page }) => {
    // Simular una sesion iniciada
    await page.route('**/api/auth/me', async (route) => {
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
  });

  test('muestra el mensaje cuando no hay cuentas', async ({ page }) => {
    await page.route('**/api/accounts', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ accounts: [] }),
      });
    });

    await page.goto('/cuentas');

    await expect(
      page.getByRole('heading', { name: 'Mis cuentas' })
    ).toBeVisible();

    await expect(
      page.getByText(/Todav.a no tienes cuentas registradas/)
    ).toBeVisible();
  });

  test('muestra las cuentas registradas', async ({ page }) => {
    await page.route('**/api/accounts', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accounts: [
            {
              id: 1,
              name: 'Mi tarjeta principal',
              accountType: 'debit',
              balance: 2500,
            },
            {
              id: 2,
              name: 'Ahorros',
              accountType: 'savings',
              balance: 5000,
            },
          ],
        }),
      });
    });

    await page.goto('/cuentas');

    await expect(
      page.getByRole('heading', { name: 'Mi tarjeta principal' })
    ).toBeVisible();

    await expect(
      page.getByRole('heading', { name: 'Ahorros' })
    ).toBeVisible();

    await expect(page.getByText('$2,500.00')).toBeVisible();
    await expect(page.getByText('$5,000.00')).toBeVisible();
  });

  test('valida que el nombre de la cuenta no este vacio', async ({ page }) => {
    await page.route('**/api/accounts', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ accounts: [] }),
      });
    });

    await page.goto('/cuentas');

    await page.getByRole('button', { name: 'Agregar cuenta' }).click();

    await expect(
      page.getByText('Escribe el nombre de la cuenta.')
    ).toBeVisible();
  });

  test('impide agregar una cuenta con saldo negativo', async ({ page }) => {
    let solicitudPostRealizada = false;

    await page.route('**/api/accounts', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ accounts: [] }),
        });
        return;
      }

      if (route.request().method() === 'POST') {
        solicitudPostRealizada = true;

        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ account: {} }),
        });
      }
    });

    await page.goto('/cuentas');

    await page.locator('#nombreCuenta').fill('Mi cuenta de prueba');
    await page.locator('#saldoCuenta').fill('-100');

    await page.getByRole('button', { name: 'Agregar cuenta' }).click();

    await expect(page.locator('#saldoCuenta')).toHaveJSProperty(
      'validity.valid',
      false
    );

    expect(solicitudPostRealizada).toBe(false);
  });

  test('agrega una cuenta correctamente', async ({ page }) => {
    await page.route('**/api/accounts', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ accounts: [] }),
        });
        return;
      }

      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            account: {
              id: 3,
              name: 'Mi cuenta nueva',
              accountType: 'debit',
              openingBalance: 1500,
              balance: 1500,
            },
          }),
        });
      }
    });

    await page.goto('/cuentas');

    await page.locator('#nombreCuenta').fill('Mi cuenta nueva');
    await page.locator('#tipoCuenta').selectOption('debit');
    await page.locator('#saldoCuenta').fill('1500');

    await page.getByRole('button', { name: 'Agregar cuenta' }).click();

    await expect(
      page.getByText(/Cuenta agregada correctamente/)
    ).toBeVisible();

    await expect(
      page.getByRole('heading', { name: 'Mi cuenta nueva' })
    ).toBeVisible();

    await expect(page.getByText('$1,500.00')).toBeVisible();
  });

  test('muestra un error cuando falla la carga de cuentas', async ({ page }) => {
    await page.route('**/api/accounts', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Error al cargar las cuentas',
        }),
      });
    });

    await page.goto('/cuentas');

    await expect(
      page.getByText('Error al cargar las cuentas')
    ).toBeVisible();
  });

});
