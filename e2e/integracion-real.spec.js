
import { test, expect } from '@playwright/test';
import { randomUUID, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';

test.describe.configure({ timeout: 120000 });

const BASE_URL = 'http://localhost:5173';

function nuevoUsuario() {
  return {
    name: 'Usuario E2E',
    email: `e2e-${randomUUID()}@example.com`,
    password: `Aa1!${randomBytes(12).toString('hex')}`,
  };
}

async function registrar(page, usuario) {
  await page.goto('/registro');

  await page.locator('#nombre').fill(usuario.name);
  await page.locator('#correo').fill(usuario.email);
  await page.locator('#password').fill(usuario.password);

  const respuesta = page.waitForResponse(
    r => r.url().endsWith('/api/auth/register')
      && r.request().method() === 'POST'
  );

  await page.getByRole('button', {
    name: 'Crear cuenta',
    exact: true,
  }).click();

  expect((await respuesta).status()).toBe(201);

  await expect(page).toHaveURL(/\/login$/);
}

async function iniciarSesion(page, usuario) {
  await page.goto('/login');

  await page.locator('#email').fill(usuario.email);
  await page.locator('#password').fill(usuario.password);

  await page.getByRole('button', {
    name: /Iniciar sesión/,
  }).click();

  await expect(page.getByRole('heading', {
    name: 'Tu dinero, en orden.',
  })).toBeVisible();
}

async function crearCuenta(page, nombre) {
  await page.goto('/cuentas');

  await page.locator('#nombreCuenta').fill(nombre);
  await page.locator('#tipoCuenta').selectOption('cash');
  await page.locator('#saldoCuenta').fill('500');

  const respuesta = page.waitForResponse(
    r => r.url().endsWith('/api/accounts')
      && r.request().method() === 'POST'
  );

  await page.getByRole('button', {
    name: 'Agregar cuenta',
  }).click();

  const res = await respuesta;

  expect(res.status()).toBe(201);

  const { account } = await res.json();

  await expect(page.getByRole('heading', {
    name: nombre,
    exact: true,
  })).toBeVisible();

  return account.id;
}

async function crearSubcategoria(page, categoria, nombre) {
  await page.goto('/subcategorias');

  await page.locator('#categoriaSubcategoria')
    .selectOption({ label: categoria });

  await page.locator('#nombreSubcategoria').fill(nombre);

  const respuesta = page.waitForResponse(
    r => r.url().endsWith('/api/subcategories')
      && r.request().method() === 'POST'
  );

  await page.getByRole('button', {
    name: 'Agregar subcategoría',
  }).click();

  const res = await respuesta;

  expect(res.status()).toBe(201);

  const { subcategory } = await res.json();

  await expect(page.getByRole('heading', {
    name: nombre,
    exact: true,
  })).toBeVisible();

  return subcategory.id;
}

async function comprobarSaldo(page, accountId, saldo) {
  await expect.poll(async () => {
    const res = await page.request.get(
      `/api/accounts/${accountId}`
    );

    expect(res.status()).toBe(200);

    const { account } = await res.json();

    return Number(account.balance);
  }).toBe(saldo);
}

async function registrarMovimiento(page, datos) {
  await page.goto('/gasto');

  await page.locator('#movement-type')
    .selectOption(datos.tipo);

  await page.locator('#movement-account')
    .selectOption(String(datos.cuenta));

  await page.locator('#expense-name')
    .fill(datos.descripcion);

  await page.locator('#expense-category')
    .selectOption({ label: datos.categoria });

  await page.locator('#movement-subcategory')
    .selectOption(String(datos.subcategoria));

  await page.locator('#expense-amount')
    .fill(String(datos.monto));

  await page.locator('#expense-date')
    .fill('2026-12-14');

  const respuesta = page.waitForResponse(
    r => r.url().endsWith('/api/transactions')
      && r.request().method() === 'POST'
  );

  await page.getByRole('button', {
    name: /Guardar movimiento/,
  }).click();

  return respuesta;
}

test.beforeEach(async ({ request, baseURL }) => {
  // Impide ejecutar estas pruebas en producción.
  expect(baseURL).toBe(BASE_URL);

  const health = await request.get('/api/health');

  expect(health.status()).toBe(200);
  expect((await health.json()).ok).toBe(true);
});


test('registro, login, persistencia de sesion y logout reales', async ({
  page,
}) => {
  const usuario = nuevoUsuario();

  await registrar(page, usuario);
  await iniciarSesion(page, usuario);

  const sesion = await page.request.get('/api/auth/me');

  expect(sesion.status()).toBe(200);

  const datos = await sesion.json();

  expect(datos.user.email).toBe(usuario.email);

  await page.reload();

  await expect(page.getByRole('heading', {
    name: 'Tu dinero, en orden.',
  })).toBeVisible();

  await page.getByRole('button', {
    name: /Cerrar sesión/,
  }).click();

  await expect(page.getByRole('heading', {
    name: '¡Hola de nuevo!',
  })).toBeVisible();

  const cerrada = await page.request.get('/api/auth/me');

  expect(cerrada.status()).toBe(401);

  await page.goto('/cuentas');

  await expect(page).toHaveURL(/\/login$/);
});

test('cuentas, ingresos, gastos, saldos e historial reales', async ({
  page,
}) => {
  const usuario = nuevoUsuario();

  await registrar(page, usuario);
  await iniciarSesion(page, usuario);

  const cuenta = await crearCuenta(page, 'Cuenta E2E');

  await comprobarSaldo(page, cuenta, 500);

  const subGasto = await crearSubcategoria(
    page, 'Comida', 'Despensa E2E'
  );

  const subIngreso = await crearSubcategoria(
    page, 'Sueldo', 'Nomina E2E'
  );

  const gasto = await registrarMovimiento(page, {
    tipo: 'expense',
    cuenta,
    descripcion: 'Gasto E2E',
    categoria: 'Comida',
    subcategoria: subGasto,
    monto: 250,
  });

  expect(gasto.status()).toBe(201);

  await comprobarSaldo(page, cuenta, 250);

  const ingreso = await registrarMovimiento(page, {
    tipo: 'income',
    cuenta,
    descripcion: 'Ingreso E2E',
    categoria: 'Sueldo',
    subcategoria: subIngreso,
    monto: 100,
  });

  expect(ingreso.status()).toBe(201);

  await comprobarSaldo(page, cuenta, 350);

  // El saldo disponible es insuficiente.
  const rechazado = await registrarMovimiento(page, {
    tipo: 'expense',
    cuenta,
    descripcion: 'Gasto rechazado E2E',
    categoria: 'Comida',
    subcategoria: subGasto,
    monto: 351,
  });

  expect(rechazado.status()).toBe(409);

  await comprobarSaldo(page, cuenta, 350);

  // Consultar historial real.
  await page.goto('/historial');

  const filaGasto = page.getByRole('row')
    .filter({ hasText: 'Gasto E2E' });

  const filaIngreso = page.getByRole('row')
    .filter({ hasText: 'Ingreso E2E' });

  await expect(filaGasto).toBeVisible();
  await expect(filaIngreso).toBeVisible();

  await expect(page.getByRole('row')
    .filter({ hasText: 'Gasto rechazado E2E' }))
    .toHaveCount(0);

  // Filtrar únicamente gastos.
  await page.getByLabel('Tipo de movimiento')
    .selectOption('expense');

  await expect(filaGasto).toBeVisible();
  await expect(filaIngreso).toHaveCount(0);

  await page.getByRole('button', {
    name: 'Limpiar filtros',
  }).click();

  await expect(filaIngreso).toBeVisible();

  // Editar el gasto de 250 a 200.
  await filaGasto.getByRole('button', {
    name: 'Editar',
  }).click();

  const formulario = page.locator('.form-edicion');

  await formulario.getByLabel('Cantidad').fill('200');

  const edicion = page.waitForResponse(
    r => r.url().includes('/api/transactions/')
      && r.request().method() === 'PUT'
  );

  await formulario.getByRole('button', {
    name: 'Guardar cambios',
  }).click();

  expect((await edicion).status()).toBe(200);

  await comprobarSaldo(page, cuenta, 400);

  await expect(formulario).toHaveCount(0);

  // Eliminar el gasto editado.
  page.once('dialog', dialog => dialog.accept());

  const eliminacion = page.waitForResponse(
    r => r.url().includes('/api/transactions/')
      && r.request().method() === 'DELETE'
  );

  await filaGasto.getByRole('button', {
    name: 'Eliminar',
  }).click();

  expect((await eliminacion).status()).toBe(200);

  await expect(filaGasto).toHaveCount(0);

  await comprobarSaldo(page, cuenta, 600);

  // Los datos deben permanecer después de recargar.
  await page.reload();

  await expect(filaIngreso).toBeVisible();
  await expect(filaGasto).toHaveCount(0);
});


test('crear meta y registrar aportaciones reales', async ({
  page,
}) => {
  const usuario = nuevoUsuario();

  await registrar(page, usuario);
  await iniciarSesion(page, usuario);

  const cuenta = await crearCuenta(page, 'Ahorros E2E');

  await page.goto('/metas');

  await page.locator('#nombreMeta')
    .fill('Comprar playera del America');

  await page.locator('#objetivoMeta').fill('500');

  await page.locator('#cuentaMeta')
    .selectOption(String(cuenta));

  const creacion = page.waitForResponse(
    r => r.url().endsWith('/api/goals')
      && r.request().method() === 'POST'
  );

  await page.getByRole('button', {
    name: 'Crear meta',
  }).click();

  const res = await creacion;

  expect(res.status()).toBe(201);

  const { goal } = await res.json();

  await expect(page.getByRole('heading', {
    name: 'Comprar playera del America',
  })).toBeVisible();

  await page.locator(`#aporte-${goal.id}`).fill('100');

  const aportacion = page.waitForResponse(
    r => r.url().endsWith(
      `/api/goals/${goal.id}/contributions`
    ) && r.request().method() === 'POST'
  );

  await page.getByRole('button', {
    name: 'Aportar',
    exact: true,
  }).click();

  expect((await aportacion).status()).toBe(200);

  const consulta = await page.request.get(
    `/api/goals/${goal.id}`
  );

  expect(consulta.status()).toBe(200);

  const datos = await consulta.json();

  expect(Number(datos.goal.savedAmount)).toBe(100);
  expect(Number(datos.goal.remainingAmount)).toBe(400);
  expect(Number(datos.goal.progressPercent)).toBe(20);

  await comprobarSaldo(page, cuenta, 500);

  await page.reload();

  await expect(page.getByRole('heading', {
    name: 'Comprar playera del America',
  })).toBeVisible();
});


test('protege los recursos pertenecientes a otros usuarios', async ({
  page,
  browser,
}) => {
  const usuarioA = nuevoUsuario();
  const usuarioB = nuevoUsuario();

  await registrar(page, usuarioA);
  await iniciarSesion(page, usuarioA);

  const cuentaA = await crearCuenta(page, 'Cuenta privada A');

  const contextoB = await browser.newContext({
    baseURL: BASE_URL,
  });

  try {
    const paginaB = await contextoB.newPage();

    await registrar(paginaB, usuarioB);
    await iniciarSesion(paginaB, usuarioB);

    await paginaB.goto('/cuentas');

    await expect(paginaB.getByRole('heading', {
      name: 'Cuenta privada A',
    })).toHaveCount(0);

    const consultar = await paginaB.request.get(
      `/api/accounts/${cuentaA}`
    );

    expect(consultar.status()).toBe(404);

    const editar = await paginaB.request.patch(
      `/api/accounts/${cuentaA}`,
      {
        data: { name: 'Cambio no autorizado' },
      }
    );

    expect(editar.status()).toBe(404);

    const eliminar = await paginaB.request.delete(
      `/api/accounts/${cuentaA}`
    );

    expect(eliminar.status()).toBe(404);

    await comprobarSaldo(page, cuentaA, 500);

    const cuentaOriginal = await page.request.get(
      `/api/accounts/${cuentaA}`
    );

    expect(cuentaOriginal.status()).toBe(200);

    const datos = await cuentaOriginal.json();

    expect(datos.account.name).toBe('Cuenta privada A');

  } finally {
    await contextoB.close();
  }
});


test('recuperacion real de contraseña y revocacion de sesion', async ({
  page,
}) => {
  const usuario = nuevoUsuario();

  await registrar(page, usuario);
  await iniciarSesion(page, usuario);

  const nuevaPassword =
    `Aa2!${randomBytes(12).toString('hex')}`;

  await page.goto('/recuperar-password');

  await page.locator('#recovery-email')
    .fill(usuario.email);

  const solicitud = page.waitForResponse(
    r => r.url().endsWith('/api/auth/forgot-password')
      && r.request().method() === 'POST'
  );

  await page.getByRole('button', {
    name: 'Enviar instrucciones',
  }).click();

  expect((await solicitud).status()).toBe(200);

  await expect(page.getByRole('status'))
    .toContainText('Si el correo está registrado');

  // Recuperar el enlace generado por el backend.
  // Exclusivamente para usuarios de prueba.
  let enlace = '';

  await expect.poll(async () => {
    const log = await readFile('backend.log', 'utf8')
      .catch(() => '');

    const marcador =
      `Enlace local para ${usuario.email}: `;

    const linea = log.split(/\r?\n/)
      .find(texto => texto.includes(marcador));

    enlace = linea
      ? linea.split(marcador)[1].trim()
      : '';

    return enlace.length > 0;

  }, { timeout: 15000 }).toBe(true);

  const resetUrl = new URL(enlace);

  expect(resetUrl.origin).toBe(BASE_URL);
  expect(resetUrl.pathname)
    .toBe('/restablecer-password');

  const token = resetUrl.searchParams.get('token');

  expect(Boolean(token)).toBe(true);

  await page.goto(enlace);

  await page.locator('#new-password')
    .fill(nuevaPassword);

  await page.locator('#confirm-password')
    .fill(nuevaPassword);

  const cambio = page.waitForResponse(
    r => r.url().endsWith('/api/auth/reset-password')
      && r.request().method() === 'POST'
  );

  await page.getByRole('button', {
    name: 'Cambiar contraseña',
  }).click();

  expect((await cambio).status()).toBe(200);

  await expect(page.getByRole('status'))
    .toContainText('Contraseña actualizada');

  // La sesión anterior ya no debe funcionar.
  const sesionAnterior = await page.request.get(
    '/api/auth/me'
  );

  expect(sesionAnterior.status()).toBe(401);

  // La contraseña anterior deja de ser válida.
  const loginAnterior = await page.request.post(
    '/api/auth/login',
    {
      data: {
        email: usuario.email,
        password: usuario.password,
      },
    }
  );

  expect(loginAnterior.status()).toBe(401);

  // El token no puede utilizarse dos veces.
  const reutilizado = await page.request.post(
    '/api/auth/reset-password',
    {
      data: {
        token,
        password: nuevaPassword,
      },
    }
  );

  expect(reutilizado.status()).toBe(400);

  // La contraseña nueva sí debe funcionar.
  await iniciarSesion(page, {
    ...usuario,
    password: nuevaPassword,
  });
});
