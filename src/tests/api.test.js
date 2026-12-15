import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiFetch, ApiError } from '../api.js';

describe('apiFetch', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('realiza una petición correctamente', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ user: { id: 1 } }),
    });

    const result = await apiFetch('/api/auth/me');

    expect(result).toEqual({ user: { id: 1 } });
    expect(fetch).toHaveBeenCalledWith('/api/auth/me', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: undefined,
    });
  });

  it('envía el cuerpo de una petición POST', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ message: 'Correcto' }),
    });

    await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'prueba@correo.com', password: 'Clave1234' },
    });

    expect(fetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        email: 'prueba@correo.com',
        password: 'Clave1234',
      }),
    }));
  });

  it('maneja errores de conexión', async () => {
    fetch.mockRejectedValue(new Error('Network error'));

    await expect(apiFetch('/api/auth/me')).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining('No se pudo conectar'),
    });
  });

  it('maneja respuestas de error del servidor', async () => {
    fetch.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ message: 'No autorizado' }),
    });

    await expect(apiFetch('/api/auth/me')).rejects.toMatchObject({
      status: 401,
      message: 'No autorizado',
    });
  });

  it('maneja respuestas sin JSON', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => {
        throw new Error('Invalid JSON');
      },
    });

    const result = await apiFetch('/api/auth/logout');

    expect(result).toBeNull();
  });

  it('utiliza el mensaje predeterminado si el servidor no envía uno', async () => {
    fetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({}),
    });

    await expect(apiFetch('/api/auth/me')).rejects.toMatchObject({
      status: 500,
      message: 'Ocurrió un error inesperado.',
    });
  });
});