import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('dotenv/config',()=>({}));
const secret='solo-pruebas-no-produccion-no-utilizar';
const keys=['PORT','NODE_ENV','FRONTEND_ORIGIN','DB_HOST','DB_PORT','DB_USER','DB_PASSWORD','DB_NAME','JWT_SECRET','PASSWORD_RESET_URL','RESEND_API_KEY','EMAIL_FROM'];
beforeEach(()=>{vi.resetModules();for(const k of keys)vi.stubEnv(k,undefined);vi.stubEnv('DB_PASSWORD','local-test');vi.stubEnv('JWT_SECRET',secret);});
afterEach(()=>{vi.unstubAllEnvs();vi.resetModules();});
const load=()=>import('../../src/config/env.js');
describe('Configuracion de entorno',()=>{
 it('rechaza ausencia de DB_PASSWORD',async()=>{vi.stubEnv('DB_PASSWORD',undefined);await expect(load()).rejects.toThrow('Falta DB_PASSWORD');});
 it.each([undefined,'corto','REEMPLAZA_CON_UN_SECRETO_MUY_LARGO_DE_PRUEBA'])('rechaza JWT no configurado',async value=>{vi.stubEnv('JWT_SECRET',value);await expect(load()).rejects.toThrow('Falta JWT_SECRET');});
 it('utiliza valores predeterminados sin incluir secretos reales',async()=>{const {env}=await load();expect(env.port).toBe(3000);expect(env.dbHost).toBe('127.0.0.1');expect(env.dbName).toBe('controlatudinero');expect(env.resendApiKey).toBe('');});
 it('respeta variables explicitas',async()=>{const values={PORT:'4000',NODE_ENV:'production',FRONTEND_ORIGIN:'https://example.com',DB_HOST:'db.internal',DB_PORT:'3307',DB_USER:'app',DB_NAME:'test',PASSWORD_RESET_URL:'https://example.com/restablecer-password',RESEND_API_KEY:'test-only',EMAIL_FROM:'CTD <test@example.com>'};for(const [k,v] of Object.entries(values))vi.stubEnv(k,v);const {env}=await load();expect(env).toMatchObject({port:4000,nodeEnv:'production',frontendOrigin:values.FRONTEND_ORIGIN,dbHost:values.DB_HOST,dbPort:3307,dbUser:'app',dbName:'test',passwordResetUrl:values.PASSWORD_RESET_URL,resendApiKey:'test-only',emailFrom:values.EMAIL_FROM});});
});
