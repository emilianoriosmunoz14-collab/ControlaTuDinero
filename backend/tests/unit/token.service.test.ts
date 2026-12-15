import { describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';

// Secreto aleatorio por ejecución: no hay credenciales escritas en el código.
const { secret } = vi.hoisted(() => ({
  secret: Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join(''),
}));
vi.mock('../../src/config/env.js', () => ({ env: { jwtSecret: secret, nodeEnv: 'test' } }));

import { hashToken, signSessionToken, verifySessionToken } from '../../src/services/token.service.js';

const nowSeconds = () => Math.floor(Date.now() / 1000);
const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

describe('signSessionToken / verifySessionToken', () => {
  it('un token recién firmado se verifica y devuelve el id del usuario', () => {
    expect(verifySessionToken(signSessionToken(42))).toBe(42);
  });

  it('cada token es distinto aunque sea del mismo usuario y del mismo segundo', () => {
    expect(signSessionToken(1)).not.toBe(signSessionToken(1));
  });

  it('el payload solo lleva sub, iss, iat, exp y jti (nada personal)', () => {
    const payload = jwt.decode(signSessionToken(7)) as Record<string, unknown>;
    expect(Object.keys(payload).sort()).toEqual(['exp', 'iat', 'iss', 'jti', 'sub']);
    expect(payload.sub).toBe('7');
  });

  it('rechaza un token con la firma alterada', () => {
    const [header, payload, signature] = signSessionToken(1).split('.');
    const forged = b64({ sub: '2', iss: 'controlatudinero', exp: nowSeconds() + 3600 });
    expect(verifySessionToken(`${header}.${forged}.${signature}`)).toBeNull();
    expect(payload).toBeTruthy();
  });

  it('rechaza un token firmado con otro secreto', () => {
    const other = jwt.sign({}, 'otro-secreto-de-prueba-que-no-es-el-real', {
      algorithm: 'HS256', issuer: 'controlatudinero', subject: '1', expiresIn: '1h',
    });
    expect(verifySessionToken(other)).toBeNull();
  });

  it('rechaza un token expirado', () => {
    const expired = jwt.sign({ sub: '1', iss: 'controlatudinero', exp: nowSeconds() - 10 }, secret, {
      algorithm: 'HS256',
    });
    expect(verifySessionToken(expired)).toBeNull();
  });

  it('rechaza un token con otro emisor', () => {
    const wrongIssuer = jwt.sign({}, secret, { algorithm: 'HS256', issuer: 'otro', subject: '1', expiresIn: '1h' });
    expect(verifySessionToken(wrongIssuer)).toBeNull();
  });

  it('rechaza un token sin firma (alg: none)', () => {
    const unsigned = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
      sub: '1', iss: 'controlatudinero', exp: nowSeconds() + 3600,
    })}.`;
    expect(verifySessionToken(unsigned)).toBeNull();
  });

  it('rechaza un token firmado con otro algoritmo (HS512)', () => {
    const hs512 = jwt.sign({}, secret, { algorithm: 'HS512', issuer: 'controlatudinero', subject: '1', expiresIn: '1h' });
    expect(verifySessionToken(hs512)).toBeNull();
  });

  it.each(['', 'basura', 'a.b.c', 'a.b'])('rechaza texto que no es un JWT (%j)', (text) => {
    expect(verifySessionToken(text)).toBeNull();
  });

  it.each(['abc', '0', '-5', '1.5'])('rechaza un sub que no es un id válido (%j)', (sub) => {
    const token = jwt.sign({}, secret, { algorithm: 'HS256', issuer: 'controlatudinero', subject: sub, expiresIn: '1h' });
    expect(verifySessionToken(token)).toBeNull();
  });

  it('rechaza un token sin sub', () => {
    const token = jwt.sign({}, secret, { algorithm: 'HS256', issuer: 'controlatudinero', expiresIn: '1h' });
    expect(verifySessionToken(token)).toBeNull();
  });
});

describe('hashToken', () => {
  it('devuelve un SHA-256 en hexadecimal (64 caracteres)', () => {
    expect(hashToken('cualquier-texto')).toMatch(/^[a-f0-9]{64}$/);
  });

  it('es determinista y distinto para entradas distintas', () => {
    expect(hashToken('a')).toBe(hashToken('a'));
    expect(hashToken('a')).not.toBe(hashToken('b'));
  });
});