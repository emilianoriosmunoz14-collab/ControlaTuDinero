# ControlaTuDinero

Aplicación web para la administración de finanzas personales que permite registrar ingresos y gastos, administrar cuentas financieras, consultar movimientos y establecer metas de ahorro.

## Aplicación desplegada

**URL:** https://controlatudinero-production.up.railway.app

## Funcionalidades principales

- Registro de usuarios.
- Inicio y cierre de sesión.
- Autenticación mediante JWT y sesiones.
- Administración de cuentas financieras.
- Administración de categorías y subcategorías.
- Registro de ingresos y gastos.
- Actualización de saldos de las cuentas.
- Consulta del historial de movimientos.
- Edición y eliminación de movimientos.
- Filtrado de transacciones.
- Creación de metas de ahorro.
- Registro de aportaciones a metas.

## Tecnologías utilizadas

### Frontend
- React 18.
- Vite.
- React Router.
- JavaScript.
- Vitest.
- Testing Library.
- Playwright.

### Backend
- Node.js.
- Express 5.
- TypeScript.
- MySQL.
- MySQL2.
- JSON Web Tokens (JWT).
- bcryptjs.
- Zod.
- Helmet.
- Express Rate Limit.
- Vitest.
- Supertest.

### Infraestructura y herramientas
- Git y GitHub.
- GitHub Actions.
- Docker.
- Railway.

## Estructura del proyecto

```text
ControlaTuDinero/
├── .github/
│   └── workflows/
├── backend/
│   ├── db/
│   ├── src/
│   ├── tests/
│   ├── package.json
│   └── README.md
├── e2e/
├── examples/
├── src/
├── package.json
├── playwright.config.js
└── PLAN_SPRINT4.md
```

## Requisitos previos

- Node.js y npm.
- MySQL Server.
- Git.
- Un navegador web moderno.

## Instalación y configuración

### 1. Clonar el repositorio

```bash
git clone https://github.com/emilianoriosmunoz14-collab/ControlaTuDinero.git
cd ControlaTuDinero
```

### 2. Instalar dependencias del frontend

Desde la raíz del proyecto:

```bash
npm ci
```

### 3. Instalar dependencias del backend

```bash
cd backend
npm ci
```

### 4. Configurar variables de entorno

Crear el archivo `.env` a partir de `.env.example`:

```bash
cp .env.example .env
```

Configurar las credenciales de MySQL y los valores necesarios para la ejecución local.

Generar un secreto JWT seguro:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

No compartir ni subir el archivo `.env` al repositorio.

### 5. Preparar la base de datos

Para una base de datos nueva, ejecutar el archivo:

```text
backend/db/01_schema.sql
```

Para las pruebas de integración, preparar la base de datos de pruebas utilizando:

```text
backend/db/01_schema_test.sql
```

Las pruebas de integración están configuradas para trabajar sobre `controlatudinero_test`.

### 6. Iniciar el backend

Desde la carpeta `backend`:

```bash
npm run dev
```

El backend estará disponible en:

```text
http://localhost:3000
```

Comprobar el estado de la API:

```text
http://localhost:3000/api/health
```

### 7. Iniciar el frontend

En otra terminal, desde la raíz del proyecto:

```bash
npm run dev
```

Vite iniciará el servidor de desarrollo del frontend.

## Pruebas automatizadas

### Frontend

Ejecutar pruebas unitarias:

```bash
npm run test:run
```

Ejecutar pruebas con cobertura:

```bash
npm run test:coverage
```

Ejecutar pruebas E2E:

```bash
npm run test:e2e
```

Consultar el reporte de Playwright:

```bash
npm run test:e2e:report
```

Compilar el frontend:

```bash
npm run build
```

### Backend

Ejecutar pruebas unitarias:

```bash
npm run test:unit
```

Ejecutar pruebas de integración:

```bash
npm run test:integration
```

Ejecutar todas las pruebas:

```bash
npm test
```

Ejecutar pruebas con cobertura:

```bash
npm run test:coverage
```

Verificar tipos de TypeScript:

```bash
npm run typecheck
```

Compilar el backend:

```bash
npm run build
```

Auditar dependencias:

```bash
npm audit
```

Para las pruebas de integración, consultar las instrucciones de configuración de MySQL en `backend/README.md`.

## API

El backend proporciona endpoints REST para la administración de usuarios, autenticación, categorías y transacciones.

Entre los endpoints documentados se encuentran:

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/health` | Verificar el estado de la API. |
| POST | `/api/auth/register` | Registrar un usuario. |
| POST | `/api/auth/login` | Iniciar sesión. |
| GET | `/api/auth/me` | Consultar la sesión activa. |
| POST | `/api/auth/logout` | Cerrar sesión. |
| GET | `/api/categories` | Consultar categorías. |
| GET | `/api/transactions` | Consultar movimientos. |
| POST | `/api/transactions` | Registrar un movimiento. |

La autenticación utiliza una cookie HttpOnly denominada `ctd_session`.

## Seguridad

El proyecto contempla las siguientes medidas:

- Contraseñas protegidas mediante bcryptjs.
- Autenticación mediante sesiones y JWT.
- Cookies HttpOnly.
- Almacenamiento de hashes de sesión en la base de datos.
- Consultas SQL parametrizadas.
- Validación de datos de entrada.
- Protección mediante Helmet.
- Limitación de solicitudes mediante Express Rate Limit.
- Separación de información por usuario autenticado.
- Protección de credenciales mediante variables de entorno.

## Integración continua y despliegue

El proyecto utiliza GitHub Actions para automatizar procesos de integración y validación del código.

Docker y Railway forman parte de la infraestructura utilizada para ejecutar y desplegar la aplicación.

El flujo de trabajo del equipo utiliza ramas independientes y Pull Requests para integrar los cambios en `develop`.

La liberación final contempla la versión estable `v1.0.0`.

## Documentación adicional

- `backend/README.md`: configuración y funcionamiento del backend.
- `PLAN_SPRINT4.md`: planeación, responsables y metas del Sprint 4.
- `CONTRATO_EQUIPO.md`: acuerdos técnicos del equipo.
- `CONTRATO_SPRINT3_CUENTAS_SUBCATEGORIAS.md`: contrato de integración del Sprint 3.

## Integrantes

- César.
- Emiliano.
- Jorge.
- Ketzary.

---

**ControlaTuDinero — Proyecto académico de desarrollo de sistemas web.**