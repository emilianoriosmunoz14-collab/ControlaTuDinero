import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Request, type Response } from 'express';
import { errorHandler } from '../../src/middlewares/errorHandler.js';

function fakeResponse() {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  return res;
}
const run = (err: unknown) => {
  const res = fakeResponse();
  errorHandler(err, {} as Request, res as unknown as Response, vi.fn());
  return res;
};

afterEach(() => vi.restoreAllMocks());

describe('errorHandler', () => {
  it('JSON mal formado responde 400', () => {
    const res = run({ type: 'entity.parse.failed' });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'El cuerpo de la petición no es un JSON válido' });
  });

  it('cuerpo demasiado grande responde 413', () => {
    const res = run({ type: 'entity.too.large' });
    expect(res.status).toHaveBeenCalledWith(413);
  });

  it('cualquier otro error responde 500 con mensaje genérico y lo registra', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = run(new Error('detalle interno que no debe llegar al cliente'));
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: 'Error interno del servidor' });
    expect(log).toHaveBeenCalledOnce();
  });

  it('un error nulo tampoco rompe el manejador', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(run(null).status).toHaveBeenCalledWith(500);
  });
});