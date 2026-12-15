import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
const m = vi.hoisted(() => ({ findUserByEmail: vi.fn(), savePasswordResetToken: vi.fn(), completePasswordReset: vi.fn(), sendPasswordResetEmail: vi.fn() }));
vi.mock('../../src/repositories/user.repository.js', () => ({ findUserByEmail: m.findUserByEmail }));
vi.mock('../../src/repositories/password-reset.repository.js', () => ({ savePasswordResetToken: m.savePasswordResetToken, completePasswordReset: m.completePasswordReset }));
vi.mock('../../src/services/password-reset-email.service.js', () => ({ sendPasswordResetEmail: m.sendPasswordResetEmail }));
vi.mock('../../src/config/env.js', () => ({ env: { jwtSecret: 'solo-pruebas-no-produccion-no-utilizar', nodeEnv: 'test' } }));
import { requestPasswordReset, resetPassword } from '../../src/controllers/password-reset.controller.js';
import { hashToken } from '../../src/services/token.service.js';
import bcrypt from 'bcryptjs';
function response() { const res = { status: vi.fn(), json: vi.fn(), set: vi.fn() }; res.status.mockReturnValue(res); res.set.mockReturnValue(res); return res; }
async function call(fn: (req: Request,res: Response)=>Promise<void>, body: unknown) { const res=response(); await fn({body} as Request,res as unknown as Response); return res; }
const email = 'test@example.com';
const token = 'a'.repeat(64);
beforeEach(() => { vi.resetAllMocks(); m.findUserByEmail.mockResolvedValue(null); m.savePasswordResetToken.mockResolvedValue(undefined); m.sendPasswordResetEmail.mockResolvedValue(undefined); });
describe('Recuperacion de contraseña: controlador', () => {
  it('rechaza correo invalido', async () => { const r=await call(requestPasswordReset,{email:'incorrecto'}); expect(r.status).toHaveBeenCalledWith(400); expect(m.findUserByEmail).not.toHaveBeenCalled(); });
  it('no revela si existe la cuenta y guarda solo el hash del token', async () => {
    const unknown=await call(requestPasswordReset,{email});
    expect(m.sendPasswordResetEmail).not.toHaveBeenCalled();
    m.findUserByEmail.mockResolvedValue({id:7,email});
    const known=await call(requestPasswordReset,{email});
    expect(known.status).toHaveBeenCalledWith(200); expect(unknown.status).toHaveBeenCalledWith(200);
    expect(known.json.mock.calls[0][0]).toEqual(unknown.json.mock.calls[0][0]);
    const raw=m.sendPasswordResetEmail.mock.calls[0][1];
    expect(raw).toMatch(/^[a-f0-9]{64}$/); expect(m.savePasswordResetToken).toHaveBeenCalledWith(7,hashToken(raw),15);
  });
  it('mantiene respuesta generica si el proveedor de correo falla', async () => {
    m.findUserByEmail.mockResolvedValue({id:7,email}); m.sendPasswordResetEmail.mockRejectedValue(new Error('proveedor no disponible'));
    const log=vi.spyOn(console,'error').mockImplementation(()=>{});
    try { const r=await call(requestPasswordReset,{email}); expect(r.status).toHaveBeenCalledWith(200); expect(log).toHaveBeenCalled(); } finally { log.mockRestore(); }
  });
  it.each([{token:'corto',password:'Clave1234'}, {token,password:'corta'}, {token,password:'á'.repeat(40)}])('rechaza token o contraseña invalida',async body=>{const r=await call(resetPassword,body);expect(r.status).toHaveBeenCalledWith(400);expect(m.completePasswordReset).not.toHaveBeenCalled();});
  it('rechaza token vencido o consumido',async()=>{m.completePasswordReset.mockResolvedValue(false);const r=await call(resetPassword,{token,password:'Clave1234'});expect(r.status).toHaveBeenCalledWith(400);});
  it('guarda hash de la contraseña y no la contraseña en claro',async()=>{m.completePasswordReset.mockResolvedValue(true);const r=await call(resetPassword,{token,password:'Clave1234'});expect(r.status).toHaveBeenCalledWith(200);const [h,p]=m.completePasswordReset.mock.calls[0];expect(h).toBe(hashToken(token));expect(p).not.toBe('Clave1234');expect(await bcrypt.compare('Clave1234',p)).toBe(true);});
});
