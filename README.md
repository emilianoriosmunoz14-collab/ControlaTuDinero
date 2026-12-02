# ControlaTuDinero

# ControlaTuDinero

Aplicación web para la administración de finanzas personales.

## Aplicación desplegada

URL: https://controlatudinero-production.up.railway.app/login

## Funcionalidades

- Registro de usuarios.
- Inicio y cierre de sesión.
- Autenticación mediante JWT.
- Administración de cuentas financieras.
- Categorías y subcategorías.
- Registro de ingresos y gastos.
- Actualización automática de saldos.
- Historial, edición, eliminación y filtros.
- Metas de ahorro y aportaciones.

## Tecnologías utilizadas

- React y Vite.
- Node.js.
- Express.
- TypeScript.
- MySQL y MySQL2.
- JWT.
- Playwright.
- GitHub Actions.
- Docker.
- Railway.

## Instalación local

1. Clonar el repositorio.
2. Ejecutar npm ci en la raíz del proyecto.
3. Ejecutar npm ci dentro de backend.
4. Configurar backend/.env a partir de .env.example.
5. Preparar la base de datos MySQL.
6. Ejecutar npm run dev en backend y frontend.

## Pruebas del backend

- npm run typecheck
- npm run build
- npm run test:integration

## Pruebas del frontend

- npm run build
- npm run test:e2e

## CI/CD

GitHub Actions ejecuta las pruebas de integración,
compilación y pruebas E2E.

Railway realiza el despliegue de la aplicación
mediante Docker.

Los cambios de la rama develop se despliegan
automáticamente después de aprobar CI.

## Integrantes

- César
- Emiliano
- Jorge
- Ketzary
