
import { test, expect } from '@playwright/test';

test.describe('Administracion de metas de ahorro', () => {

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
    // Simular metas vacias inicialmente
    await page.route('**/api/goals', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            goals: [],
          }),
        });
      }
    });

    // Simular cuentas disponibles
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
  });

  test('muestra el formulario para crear una meta', async ({ page }) => {
    await page.goto('/metas');

    await expect(
      page.getByRole('heading', { name: 'Mis metas de ahorro' })
    ).toBeVisible();

    await expect(
      page.getByRole('heading', { name: 'Crear una meta' })
    ).toBeVisible();

    await expect(page.locator('#nombreMeta')).toBeVisible();
    await expect(page.locator('#objetivoMeta')).toBeVisible();
    await expect(page.locator('#fechaMeta')).toBeVisible();
    await expect(page.locator('#cuentaMeta')).toBeVisible();

    await expect(
      page.getByRole('button', { name: 'Crear meta' })
    ).toBeEnabled();
  });

  test('muestra el mensaje cuando no hay metas', async ({ page }) => {
    await page.goto('/metas');

    await expect(
      page.getByText(/Todav.a no tienes metas/)
    ).toBeVisible();

    await expect(
      page.getByText('$0.00', { exact: true }).first()
    ).toBeVisible();

    await expect(
      page.getByText('0 de 0', { exact: true })
    ).toBeVisible();
  });

  test('valida que el nombre de la meta no este vacio', async ({ page }) => {
    await page.goto('/metas');

    await page.locator('#objetivoMeta').fill('10000');
    await page.locator('#cuentaMeta').selectOption('1');

    await page.getByRole('button', { name: 'Crear meta' }).click();

    await expect(
      page.getByText('Escribe el nombre de tu meta.')
    ).toBeVisible();
  });

  test('valida que el objetivo sea mayor que cero', async ({ page }) => {
    await page.goto('/metas');

    await page.locator('#nombreMeta').fill('Comprar una laptop');
    await page.locator('#objetivoMeta').fill('0');
    await page.locator('#cuentaMeta').selectOption('1');

    // Desactivar la validacion HTML para probar la validacion de React
    await page.locator('#objetivoMeta')
      .locator('xpath=ancestor::form')
      .evaluate((form) => {
        form.noValidate = true;
      });

    await page.getByRole('button', { name: 'Crear meta' }).click();

    await expect(
      page.getByText('El objetivo debe ser mayor que cero.')
    ).toBeVisible();
  });

  test('crea una meta correctamente', async ({ page }) => {
    await page.route('**/api/goals', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            goals: [],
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
            goal: {
              id: 1,
              ...body,
              accountName: 'Cuenta principal',
              savedAmount: 0,
              remainingAmount: body.targetAmount,
              progressPercent: 0,
              completed: false,
            },
          }),
        });
      }
    });

    await page.goto('/metas');

    await page.locator('#nombreMeta').fill('Comprar una laptop');
    await page.locator('#objetivoMeta').fill('15000');
    await page.locator('#fechaMeta').fill('2027-06-30');
    await page.locator('#cuentaMeta').selectOption('1');

    await page.getByRole('button', { name: 'Crear meta' }).click();

    await expect(
      page.getByText(/Tu meta se cre/)
    ).toBeVisible();

    await expect(
      page.getByRole('heading', { name: 'Comprar una laptop' })
    ).toBeVisible();

    await expect(
      page.getByText('$15,000.00', { exact: true }).first()
    ).toBeVisible();

    await expect(
      page.getByText('0 de 1', { exact: true })
    ).toBeVisible();
  });

  test('registra una aportacion correctamente', async ({ page }) => {
    await page.route('**/api/goals', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          goals: [
            {
              id: 1,
              name: 'Comprar una laptop',
              targetAmount: 10000,
              savedAmount: 2000,
              remainingAmount: 8000,
              progressPercent: 20,
              completed: false,
              targetDate: '2027-06-30',
              accountName: 'Cuenta principal',
            },
          ],
        }),
      });
    });

    await page.route('**/api/goals/1/contributions', async (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            goal: {
              id: 1,
              name: 'Comprar una laptop',
              targetAmount: 10000,
              savedAmount: 3000,
              remainingAmount: 7000,
              progressPercent: 30,
              completed: false,
              targetDate: '2027-06-30',
              accountName: 'Cuenta principal',
            },
          }),
        });
      }
    });

    await page.goto('/metas');

    await page.locator('#aporte-1').fill('1000');

    await page.getByRole('button', { name: 'Aportar' }).click();

    await expect(
      page.getByText(/Aportaci.n registrada correctamente/)
    ).toBeVisible();

    await expect(
  page.getByText('$3,000.00', { exact: true }).first()
).toBeVisible();

    await expect(
      page.getByText('30.0%', { exact: true })
    ).toBeVisible();
  });

});
