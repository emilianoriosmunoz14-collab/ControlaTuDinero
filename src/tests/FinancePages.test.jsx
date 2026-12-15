import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Cuentas from '../pages/Cuentas.jsx';
import Subcategorias from '../pages/Subcategorias.jsx';
import Metas from '../pages/Metas.jsx';
import Dashboard from '../pages/Dashboard.jsx';
import Historial from '../pages/Historial.jsx';
import { apiFetch } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
vi.mock('../api.js',()=>({apiFetch:vi.fn()}));
vi.mock('../context/AuthContext.jsx',()=>({useAuth:vi.fn()}));
const account={id:1,name:'Efectivo prueba',accountType:'cash',openingBalance:'500.00',balance:'500.00'};
const categories=[{id:1,name:'Comida',type:'expense'},{id:2,name:'Sueldo',type:'income'}];
const subs=[{id:1,categoryId:1,categoryName:'Comida',name:'Despensa'},{id:2,categoryId:2,categoryName:'Sueldo',name:'Nomina'}];
const tx={id:1,type:'expense',amount:'50.00',date:'2026-12-15',description:'Compra prueba',categoryId:1,categoryName:'Comida',subcategoryId:1,subcategoryName:'Despensa',accountId:1,accountName:account.name};
const goal={id:1,name:'Meta prueba',accountId:1,accountName:account.name,targetAmount:'500.00',savedAmount:'0.00',remainingAmount:'500.00',progressPercent:0,completed:false,targetDate:null};
let data;
function mount(Component){return render(<MemoryRouter><Component/></MemoryRouter>);}
const field=(id)=>document.getElementById(id);
const change=(id,value)=>fireEvent.change(field(id),{target:{value}});
const click=(name)=>fireEvent.click(screen.getByRole('button',{name}));
beforeEach(()=>{vi.resetAllMocks();data={'/api/accounts':{accounts:[account]},'/api/categories':{categories},'/api/subcategories':{subcategories:subs},'/api/transactions':{transactions:[tx]},'/api/goals':{goals:[]}};useAuth.mockReturnValue({user:{id:1,name:'Prueba',email:'test@example.com'},loading:false,isAuthenticated:true,login:vi.fn(),logout:vi.fn()});apiFetch.mockImplementation(async(path,options)=>{if(!options||!options.method||options.method==='GET')return data[path];throw new Error('Peticion no configurada');});});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe('Cuentas y subcategorias',()=>{
 it('carga cuentas y agrega una nueva',async()=>{mount(Cuentas);await screen.findByRole('heading',{name:account.name});click('Agregar cuenta');expect(await screen.findByText('Escribe el nombre de la cuenta.')).toBeInTheDocument();change('nombreCuenta','Nueva cuenta');change('tipoCuenta','cash');change('saldoCuenta','100');apiFetch.mockResolvedValueOnce({account:{...account,id:2,name:'Nueva cuenta',balance:'100'}});click('Agregar cuenta');expect(await screen.findByRole('heading',{name:'Nueva cuenta'})).toBeInTheDocument();expect(apiFetch).toHaveBeenLastCalledWith('/api/accounts',{method:'POST',body:{name:'Nueva cuenta',accountType:'cash',openingBalance:100}});});
 it('muestra error al cargar cuentas',async()=>{apiFetch.mockRejectedValueOnce(new Error('Error prueba'));mount(Cuentas);expect(await screen.findByText('Error prueba')).toBeInTheDocument();});
 it('carga subcategorias, valida campos y guarda una nueva',async()=>{mount(Subcategorias);await screen.findByRole('heading',{name:'Despensa'});click('Agregar subcategoría');expect(await screen.findByText('Selecciona una categoría.')).toBeInTheDocument();change('categoriaSubcategoria','1');click('Agregar subcategoría');expect(await screen.findByText('Escribe el nombre de la subcategoría.')).toBeInTheDocument();change('nombreSubcategoria','Supermercado');apiFetch.mockResolvedValueOnce({subcategory:{id:3,categoryId:1,name:'Supermercado'}});click('Agregar subcategoría');expect(await screen.findByRole('heading',{name:'Supermercado'})).toBeInTheDocument();expect(apiFetch).toHaveBeenLastCalledWith('/api/subcategories',{method:'POST',body:{categoryId:1,name:'Supermercado'}});});
});
describe('Metas de ahorro',()=>{
 it('crea una meta y aporta una cantidad',async()=>{mount(Metas);await waitFor(()=>expect(field('cuentaMeta').options.length).toBe(2));click('Crear meta');expect(await screen.findByText('Escribe el nombre de tu meta.')).toBeInTheDocument();change('nombreMeta','Meta prueba');change('objetivoMeta','500');click('Crear meta');expect(await screen.findByText('Selecciona la cuenta relacionada con tu meta.')).toBeInTheDocument();change('cuentaMeta','1');apiFetch.mockResolvedValueOnce({goal});click('Crear meta');expect(await screen.findByRole('heading',{name:'Meta prueba'})).toBeInTheDocument();change('aporte-1','100');apiFetch.mockResolvedValueOnce({goal:{...goal,savedAmount:'100.00',remainingAmount:'400.00',progressPercent:20}});click('Aportar');expect(await screen.findByText('¡Aportación registrada correctamente!')).toBeInTheDocument();expect(screen.getByText('20.0%')).toBeInTheDocument();expect(apiFetch).toHaveBeenLastCalledWith('/api/goals/1/contributions',{method:'POST',body:{amount:100}});});
});
describe('Dashboard',()=>{
 it('muestra login y entrega las credenciales al contexto',async()=>{const login=vi.fn().mockResolvedValue({});useAuth.mockReturnValue({loading:false,isAuthenticated:false,login,logout:vi.fn()});mount(Dashboard);click(/Iniciar sesión/);expect(await screen.findByText('Escribe tu correo y contraseña para continuar.')).toBeInTheDocument();change('email','test@example.com');change('password','Clave1234');click(/Iniciar sesión/);await waitFor(()=>expect(login).toHaveBeenCalledWith('test@example.com','Clave1234'));});
 it('envia un ingreso sin descripcion y actualiza el saldo',async()=>{mount(Dashboard);await waitFor(()=>expect(field('movement-account').options.length).toBe(2));change('movement-type','income');change('movement-account','1');change('expense-category','2');change('movement-subcategory','2');change('expense-amount','100');change('expense-date','2026-12-15');apiFetch.mockResolvedValueOnce({transaction:{...tx,id:2,type:'income',description:'',amount:'100.00',categoryId:2,subcategoryId:2},balance:'600.00'});click(/Guardar movimiento/);expect(await screen.findByText(/¡Ingreso registrado!/)).toBeInTheDocument();expect(apiFetch).toHaveBeenLastCalledWith('/api/transactions',expect.objectContaining({method:'POST',body:expect.objectContaining({type:'income',description:'',amount:100,accountId:1})}));});
});
describe('Historial',()=>{
 it('filtra y elimina un movimiento',async()=>{mount(Historial);const row=await screen.findByRole('row',{name:/Compra prueba/});fireEvent.change(screen.getByLabelText('Tipo de movimiento'),{target:{value:'income'}});expect(await screen.findByText('No hay movimientos que coincidan con los filtros.')).toBeInTheDocument();click('Limpiar filtros');expect(await screen.findByRole('row',{name:/Compra prueba/})).toBeInTheDocument();vi.spyOn(window,'confirm').mockReturnValue(true);data['/api/transactions']={transactions:[]};apiFetch.mockResolvedValueOnce({});fireEvent.click(within(screen.getByRole('row',{name:/Compra prueba/})).getByRole('button',{name:'Eliminar'}));expect(await screen.findByText('Aún no tienes movimientos')).toBeInTheDocument();expect(apiFetch).toHaveBeenCalledWith('/api/transactions/1',{method:'DELETE'});});
});
