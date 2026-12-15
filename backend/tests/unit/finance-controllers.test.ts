import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
const m=vi.hoisted(()=>({createAccount:vi.fn(),deleteAccount:vi.fn(),getAccount:vi.fn(),listAccounts:vi.fn(),updateAccount:vi.fn(),findCategoryById:vi.fn(),createSubcategory:vi.fn(),deleteSubcategory:vi.fn(),getSubcategory:vi.fn(),listSubcategories:vi.fn(),renameSubcategory:vi.fn(),createTransaction:vi.fn(),updateTransaction:vi.fn(),deleteTransaction:vi.fn(),listTransactionsByUser:vi.fn()}));
vi.mock('../../src/repositories/account.repository.js',()=>({createAccount:m.createAccount,deleteAccount:m.deleteAccount,getAccount:m.getAccount,listAccounts:m.listAccounts,updateAccount:m.updateAccount}));
vi.mock('../../src/repositories/category.repository.js',()=>({findCategoryById:m.findCategoryById}));
vi.mock('../../src/repositories/subcategory.repository.js',()=>({createSubcategory:m.createSubcategory,deleteSubcategory:m.deleteSubcategory,getSubcategory:m.getSubcategory,listSubcategories:m.listSubcategories,renameSubcategory:m.renameSubcategory}));
vi.mock('../../src/db/pool.js',()=>({pool:{}}));
vi.mock('../../src/repositories/transaction.repository.js',async importOriginal=>({...await importOriginal<typeof import('../../src/repositories/transaction.repository.js')>(),createTransaction:m.createTransaction,updateTransaction:m.updateTransaction,deleteTransaction:m.deleteTransaction,listTransactionsByUser:m.listTransactionsByUser}));
import * as account from '../../src/controllers/account.controller.js';
import * as sub from '../../src/controllers/subcategory.controller.js';
import * as tx from '../../src/controllers/transaction.controller.js';
import { TransactionError } from '../../src/repositories/transaction.repository.js';
type Handler=(req:Request,res:Response)=>Promise<void>;
async function call(fn:Handler, body:unknown={}, id='1', query:Record<string,unknown>={}){const res={status:vi.fn(),json:vi.fn()};res.status.mockReturnValue(res);await fn({authUserId:7,body,params:{id},query} as unknown as Request,res as unknown as Response);return res;}
async function status(fn:Handler, expected:number, body:unknown={},id='1',query:Record<string,unknown>={}){const r=await call(fn,body,id,query);expect(r.status).toHaveBeenCalledWith(expected);return r;}
const a={name:'Cuenta',accountType:'cash'};const s={name:'Comida propia',categoryId:1};const t={type:'expense',amount:'10.00',date:'2026-12-15',description:'Gasto',categoryId:1,subcategoryId:2,accountId:3};
beforeEach(()=>{vi.resetAllMocks();m.findCategoryById.mockResolvedValue({id:1,type:'expense'});m.getSubcategory.mockResolvedValue({id:2,categoryId:1});});
describe('Ramas de cuentas',()=>{
 it('acepta saldo omitido y rechaza saldo invalido',async()=>{m.createAccount.mockResolvedValue({id:1});await status(account.postAccount,201,a);expect(m.createAccount).toHaveBeenCalledWith(expect.objectContaining({openingBalance:'0.00',userId:7}));await status(account.postAccount,400,{...a,openingBalance:'-1'});await status(account.postAccount,400,{});});
 it('consulta inexistente e identificador invalido',async()=>{m.getAccount.mockResolvedValue(null);await status(account.getOneAccount,404);await status(account.getOneAccount,400,{},'0');});
 it('rechaza cambios vacios e id invalido',async()=>{await status(account.patchAccount,400,{});await status(account.patchAccount,400,{name:'Valido'},'0');});
 it.each(['post','patch'] as const)('duplicado al %s',async kind=>{const fn=kind==='post'?account.postAccount:account.patchAccount;const mock=kind==='post'?m.createAccount:m.updateAccount;mock.mockRejectedValue({code:'ER_DUP_ENTRY'});await status(fn,409,a);});
 it.each([null,'error',{}, {code:'OTRO'}])('propaga errores inesperados al crear cuenta',async error=>{m.createAccount.mockRejectedValue(error);await expect(call(account.postAccount,a)).rejects.toEqual(error);});
 it('propaga error inesperado de edicion',async()=>{m.updateAccount.mockRejectedValue(new Error('fallo'));await expect(call(account.patchAccount,{name:'X'})).rejects.toThrow('fallo');});
 it('elimina cuenta propia sin referencias',async()=>{m.deleteAccount.mockResolvedValue(true);await status(account.removeAccount,200);expect(m.deleteAccount).toHaveBeenCalledWith(7,1);});
 it('rechaza eliminacion con id invalido o cuenta ausente',async()=>{m.deleteAccount.mockResolvedValue(false);await status(account.removeAccount,404);await status(account.removeAccount,400,{},'0');});
 it.each(['ER_ROW_IS_REFERENCED','ER_ROW_IS_REFERENCED_2'])('protege cuenta referenciada (%s)',async code=>{m.deleteAccount.mockRejectedValue({code});await status(account.removeAccount,409);});
 it.each([null,'error',{}, {code:'OTRO'}])('propaga errores inesperados al eliminar',async error=>{m.deleteAccount.mockRejectedValue(error);await expect(call(account.removeAccount)).rejects.toEqual(error);});
});
describe('Ramas de subcategorias',()=>{
 it('valida filtro opcional y consulta por propietario',async()=>{m.listSubcategories.mockResolvedValue([]);await status(sub.getSubcategories,200);expect(m.listSubcategories).toHaveBeenCalledWith(7,undefined);await status(sub.getSubcategories,200,{},'1',{categoryId:'1'});expect(m.listSubcategories).toHaveBeenCalledWith(7,1);await status(sub.getSubcategories,400,{},'1',{categoryId:'0'});});
 it('rechaza categoria inexistente',async()=>{m.findCategoryById.mockResolvedValue(null);await status(sub.postSubcategory,400,s);});
 it('rechaza duplicado al crear',async()=>{m.createSubcategory.mockRejectedValue({code:'ER_DUP_ENTRY'});await status(sub.postSubcategory,409,s);});
 it.each([null,'error',{}, {code:'OTRO'}])('propaga errores inesperados',async error=>{m.createSubcategory.mockRejectedValue(error);await expect(call(sub.postSubcategory,s)).rejects.toEqual(error);});
 it('edita subcategoria propia',async()=>{m.renameSubcategory.mockResolvedValue({id:1,name:'Nueva'});await status(sub.patchSubcategory,200,{name:'Nueva'});expect(m.renameSubcategory).toHaveBeenCalledWith(7,1,'Nueva');});
 it('rechaza edicion invalida o recurso inexistente',async()=>{m.renameSubcategory.mockResolvedValue(null);await status(sub.patchSubcategory,404,{name:'Nueva'});await status(sub.patchSubcategory,400,{});await status(sub.patchSubcategory,400,{name:'Nueva'},'0');});
 it('rechaza duplicado al editar',async()=>{m.renameSubcategory.mockRejectedValue({code:'ER_DUP_ENTRY'});await status(sub.patchSubcategory,409,{name:'Nueva'});});
 it('propaga error de edicion',async()=>{m.renameSubcategory.mockRejectedValue(new Error('fallo'));await expect(call(sub.patchSubcategory,{name:'Nueva'})).rejects.toThrow('fallo');});
 it('elimina subcategoria propia libre',async()=>{m.deleteSubcategory.mockResolvedValue(true);await status(sub.removeSubcategory,200);await status(sub.removeSubcategory,400,{},'0');});
 it.each(['ER_ROW_IS_REFERENCED','ER_ROW_IS_REFERENCED_2'])('rechaza subcategoria en uso (%s)',async code=>{m.deleteSubcategory.mockRejectedValue({code});await status(sub.removeSubcategory,409);});
 it('propaga error al eliminar',async()=>{m.deleteSubcategory.mockRejectedValue(new Error('fallo'));await expect(call(sub.removeSubcategory)).rejects.toThrow('fallo');});
});
describe('Ramas de movimientos',()=>{
 it('edicion invalida: ID, cuerpo, cantidad o categoria',async()=>{await status(tx.putTransaction,400,t,'0');await status(tx.putTransaction,400,{});await status(tx.putTransaction,400,{...t,amount:'0'});await status(tx.putTransaction,400,{...t,amount:'1.001'});m.findCategoryById.mockResolvedValue(null);await status(tx.putTransaction,400,t);});
 it('rechaza eliminar identificador invalido',async()=>{await status(tx.deleteTransactionHandler,400,{},'0');});
 it('crea ingreso con descripcion opcional',async()=>{m.findCategoryById.mockResolvedValue({id:1,type:'income'});m.createTransaction.mockResolvedValue({transaction:{id:1},balance:'10.00'});await status(tx.postTransaction,201,{...t,type:'income',description:undefined});expect(m.createTransaction).toHaveBeenCalledWith(expect.objectContaining({description:null,userId:7}));});
 it('edita ingreso con descripcion opcional',async()=>{m.findCategoryById.mockResolvedValue({id:1,type:'income'});m.updateTransaction.mockResolvedValue({transaction:{id:1},balance:'10.00'});await status(tx.putTransaction,200,{...t,type:'income',description:undefined});expect(m.updateTransaction).toHaveBeenCalledWith(7,1,expect.objectContaining({description:null}));});
 it.each(['ER_NO_REFERENCED_ROW','ER_NO_REFERENCED_ROW_2'])('error de integridad (%s)',async code=>{m.createTransaction.mockRejectedValue({code});await status(tx.postTransaction,400,t);m.updateTransaction.mockRejectedValue({code});await status(tx.putTransaction,400,t);m.deleteTransaction.mockRejectedValue({code});await status(tx.deleteTransactionHandler,400);});
 it.each([null,'error',{}, {code:'OTRO'}])('propaga errores no reconocidos',async error=>{m.createTransaction.mockRejectedValue(error);await expect(call(tx.postTransaction,t)).rejects.toEqual(error);});
 it('propaga errores desconocidos al editar o eliminar',async()=>{m.updateTransaction.mockRejectedValue(new Error('fallo'));m.deleteTransaction.mockRejectedValue(new Error('fallo'));await expect(call(tx.putTransaction,t)).rejects.toThrow('fallo');await expect(call(tx.deleteTransactionHandler)).rejects.toThrow('fallo');});
 it('conserva el codigo de un error de negocio',async()=>{m.deleteTransaction.mockRejectedValue(new TransactionError(404,'Movimiento no encontrado'));await status(tx.deleteTransactionHandler,404);});
});
