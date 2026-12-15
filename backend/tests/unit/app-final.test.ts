import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
vi.mock('../../src/db/pool.js',()=>({pool:{}}));
vi.mock('../../src/config/env.js',()=>({env:{nodeEnv:'test',frontendOrigin:'http://localhost:5173',jwtSecret:'solo-pruebas-no-produccion-no-utilizar'}}));
import { app } from '../../src/app.js';
describe('Seguridad y rutas HTTP',()=>{
 it('responde health y elimina la cabecera de Express',async()=>{const r=await request(app).get('/api/health');expect(r.status).toBe(200);expect(r.body.ok).toBe(true);expect(r.headers['x-powered-by']).toBeUndefined();});
 it('rechaza cambios desde origen no autorizado',async()=>{const r=await request(app).post('/api/auth/register').set('Origin','https://example.com').send({});expect(r.status).toBe(403);});
 it('permite origen propio pero sigue validando el cuerpo',async()=>{const r=await request(app).post('/api/auth/register').set('Origin','http://localhost:5173').send({});expect(r.status).toBe(400);});
 it('devuelve 404 JSON para API inexistente',async()=>{const r=await request(app).get('/api/inexistente');expect(r.status).toBe(404);expect(r.body.message).toBe('Ruta no encontrada');});
 it('devuelve 404 para recurso inexistente en entorno test',async()=>{const r=await request(app).get('/inexistente');expect(r.status).toBe(404);});
});
