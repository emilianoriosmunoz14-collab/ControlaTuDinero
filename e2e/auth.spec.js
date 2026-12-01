
import { test, expect } from '@playwright/test';

test.describe('Autenticacion y registro', () => {

  // Evita que las pruebas intenten conectarse al backend real.
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'No autenticado',
        }),
      });
    });
  });

  test('muestra errores cuando el registro esta vacio', async ({ page }) => {
    await page.goto('/registro');

    await page.getByRole('button', { name: 'Crear cuenta' }).click();

    await expect(page.getByText('Escribe tu nombre.')).toBeVisible();
    await expect(page.getByText('Escribe un correo válido.')).toBeVisible();
    await expect(
      page.getByText('La contraseña debe tener al menos 8 caracteres.')
    ).toBeVisible();
  });

  test('valida el correo y la longitud de la contraseña', async ({ page }) => {
    await page.goto('/registro');

    await page.locator('#nombre').fill('Usuario de prueba');
    await page.locator('#correo').fill('correo-invalido');
    await page.locator('#password').fill('123');

    await page.getByRole('button', { name: 'Crear cuenta' }).click();

    await expect(page.getByText('Escribe un correo válido.')).toBeVisible();
    await expect(
      page.getByText('La contraseña debe tener al menos 8 caracteres.')
    ).toBeVisible();
  });

  test('redirige al login si no existe una sesion', async ({ page }) => {
    await page.goto('/cuentas');

    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole('heading', { name: '¡Hola de nuevo!' })
    ).toBeVisible();
  });

  test('muestra un error con credenciales incorrectas', async ({ page }) => {
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Credenciales incorrectas',
        }),
      });
    });

    await page.goto('/login');

    await page.locator('#email').fill('usuario@prueba.com');
    await page.locator('#password').fill('ClavePrueba123');

    await page.getByRole('button', { name: /Iniciar sesión/ }).click();

    await expect(
      page.getByText('Correo o contraseña incorrectos.')
    ).toBeVisible();
  });

  test('permite iniciar sesion correctamente', async ({ page }) => {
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

    await page.route('**/api/categories', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ categories: [] }),
      });
    });

    await page.route('**/api/transactions', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ transactions: [] }),
      });
    });

    await page.route('**/api/accounts', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ accounts: [] }),
      });
    });

    await page.route('**/api/subcategories', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ subcategories: [] }),
      });
    });

    await page.goto('/login');

    await page.locator('#email').fill('usuario@prueba.com');
    await page.locator('#password').fill('ClavePrueba123');

    await page.getByRole('button', { name: /Iniciar sesión/ }).click();

    await expect(
      page.getByRole('heading', { name: 'Tu dinero, en orden.' })
    ).toBeVisible();

    await expect(page.getByText('Usuario de prueba')).toBeVisible();
  });

  test('registra una cuenta correctamente', async ({ page }) => {
    await page.route('**/api/auth/register', async (route) => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Cuenta creada correctamente',
        }),
      });
    });

    await page.goto('/registro');

    await page.locator('#nombre').fill('Usuario de prueba');
    await page.locator('#correo').fill('nuevo@prueba.com');
    await page.locator('#password').fill('ClavePrueba123');

    await page.getByRole('button', { name: 'Crear cuenta' }).click();

    await expect(page.getByRole('alert')).toContainText(
      '¡Cuenta creada! Te llevamos al inicio de sesión…'
    );
  });

});
