import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type NextFunction, type Request, type Response } from 'express';

const { secret, execute } = vi.hoisted(() => ({
  secret: Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join(''),
  execute: vi.fn(),
}));
vi.mock('../../src/config/env.js', () => ({ env: { jwtSecret: secret, nodeEnv: 'test' } }));
vi.mock('../../src/db/pool.js', () => ({ pool: { execute } }));

import { requireAuth } from '../../src/middlewares/requireAuth.js';
import { hashToken, signSessionToken } from '../../src/services/token.service.js';

function call(cookies: Record<string, unknown> | undefined) {
  const req = { cookies } as unknown as Request;
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  const next = vi.fn() as unknown as NextFunction;
  return { req, res, next, done: requireAuth(req, res as unknown as Response, next) };
}

beforeEach(() => execute.mockReset());

describe('requireAuth', () => {
  it.each([undefined, {}, { ctd_session: '' }, { ctd_session: 123 }])('sin cookie válida responde 401 (%j)', async (cookies) => {
    const { res, next, done } = call(cookies as Record<string, unknown> | undefined);
    await done;
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ message: 'Debes iniciar sesión' });
    expect(next).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('un token inválido se rechaza sin consultar la base de datos', async () => {
    const { res, next, done } = call({ ctd_session: 'esto-no-es-un-jwt' });
    await done;
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('un JWT válido sin sesión activa en la base (revocada o expirada) responde 401', async () => {
    execute.mockResolvedValue([[]]);
    const { res, next, done } = call({ ctd_session: signSessionToken(5) });
    await done;
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ message: 'Sesión no válida o expirada' });
    expect(next).not.toHaveBeenCalled();
  });

  it('un JWT válido con sesión activa deja pasar y guarda el id del usuario', async () => {
    execute.mockResolvedValue([[{ id: 1 }]]);
    const token = signSessionToken(9);
    const { req, res, next, done } = call({ ctd_session: token });
    await done;
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
    expect((req as Request & { authUserId?: number }).authUserId).toBe(9);
    // La consulta busca por hash del token y por el dueño: el token solo vale para su usuario.
    expect(execute.mock.calls[0][1]).toEqual([hashToken(token), 9]);
  });
});