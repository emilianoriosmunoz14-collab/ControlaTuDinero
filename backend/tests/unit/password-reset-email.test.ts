import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { env } = vi.hoisted(() => ({ env: {
  nodeEnv: 'test', passwordResetUrl: 'http://localhost:5173/restablecer-password',
  resendApiKey: '', emailFrom: 'CTD <test@example.com>',
}}));
vi.mock('../../src/config/env.js', () => ({ env }));
import { sendPasswordResetEmail } from '../../src/services/password-reset-email.service.js';

const email = 'test@example.com';
const token = 'a'.repeat(64);
const send = () => sendPasswordResetEmail(email, token);
const fetchMock = vi.fn();
beforeEach(() => {
  env.nodeEnv = 'test'; env.resendApiKey = '';
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'info').mockImplementation(() => {});
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('Entrega de enlaces de recuperacion', () => {
  it.each(['test', 'development'])('entrega local en %s sin enviar correo', async mode => {
    env.nodeEnv = mode;
    await send();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(console.info).toHaveBeenCalledWith(expect.stringContaining(`token=${token}`));
  });
  it('en produccion no imprime el enlace si falta la API key', async () => {
    env.nodeEnv = 'production';
    await expect(send()).rejects.toThrow('RESEND_API_KEY');
    expect(console.info).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('envia un enlace con el token correcto usando Resend simulado', async () => {
    env.nodeEnv = 'production'; env.resendApiKey = 'key-solo-de-prueba';
    fetchMock.mockResolvedValue({ ok: true });
    await send();
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer key-solo-de-prueba');
    const body = JSON.parse(options.body);
    expect(body.to).toEqual([email]);
    expect(body.from).toBe(env.emailFrom);
    expect(body.text).toContain(`token=${token}`);
    expect(console.info).not.toHaveBeenCalled();
  });
  it('propaga el error HTTP de Resend', async () => {
    env.resendApiKey = 'key-solo-de-prueba';
    fetchMock.mockResolvedValue({ ok: false, status: 403 });
    await expect(send()).rejects.toThrow('HTTP 403');
  });
});
