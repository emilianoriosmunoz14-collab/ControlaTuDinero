import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import App from '../App.jsx';
import Registro from '../pages/Registro.jsx';
import Dashboard from '../pages/Dashboard.jsx';
import Historial from '../pages/Historial.jsx';
import Cuentas from '../pages/Cuentas.jsx';
import Subcategorias from '../pages/Subcategorias.jsx';
import Metas from '../pages/Metas.jsx';
import { apiFetch } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

vi.mock('../api.js', () => ({ apiFetch: vi.fn() }));
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: vi.fn() }));
const account = { id: 1, name: 'Efectivo prueba', accountType: 'cash', balance: '500.00', openingBalance: '500.00' };
const categories = [{id:1,name:'Comida',type:'expense'},{id:2,name:'Sueldo',type:'income'}];
const subs = [{id:1,categoryId:1,categoryName:'Comida',name:'Despensa'},{id:2,categoryId:2,categoryName:'Sueldo',name:'Nomina'}];
const tx = {id:1,type:'expense',amount:'50.00',date:'2026-12-15',description:'Compra prueba',categoryId:1,categoryName:'Comida',subcategoryId:1,subcategoryName:'Despensa',accountId:1,accountName:account.name};
const income = {...tx,id:2,type:'income',amount:'100.00',date:'2026-12-14',description:'Sueldo prueba',categoryId:2,categoryName:'Sueldo',subcategoryId:2,subcategoryName:'Nomina'};
const goal = {id:1,name:'Meta prueba',accountId:1,accountName:account.name,targetAmount:'500.00',savedAmount:'0.00',remainingAmount:'500.00',progressPercent:0,completed:false,targetDate:'2026-12-30'};
let data, auth, mutate;
function Location() { const {pathname}=useLocation(); return <output data-testid="location">{pathname}</output>; }
function mount(Component, path='/') { return render(<MemoryRouter initialEntries={[path]}><Component/><Location/></MemoryRouter>); }
const field = id => document.getElementById(id);
const change = (id,value) => fireEvent.change(field(id),{target:{value}});
const click = name => fireEvent.click(screen.getByRole('button',{name}));
const err = (status,message) => Object.assign(new Error(message),{status});
const locationIs = path => expect(screen.getByTestId('location')).toHaveTextContent(path);
const row = () => screen.getByRole('row',{name:/Compra prueba/});
const editor = () => within(document.querySelector('.form-edicion'));
const edit = (label,value) => fireEvent.change(editor().getByLabelText(label),{target:{value}});
const submitEdit = () => fireEvent.click(editor().getByRole('button',{name:'Guardar cambios'}));
async function openHistory() { mount(Historial); await screen.findByRole('row',{name:/Compra prueba/}); }
async function openEditor() { await openHistory(); fireEvent.click(within(row()).getByRole('button',{name:'Editar'})); }
async function dashboard() { mount(Dashboard); await waitFor(()=>expect(field('movement-account').options.length).toBe(2)); }
function fillExpense(amount='50') { change('movement-account','1');change('expense-name','Gasto nuevo');change('expense-category','1');change('movement-subcategory','1');change('expense-amount',amount);change('expense-date','2026-12-15'); }
function submitMovement() { fireEvent.submit(document.querySelector('.expense-form')); }
function registration() { mount(Registro,'/registro');change('nombre',' Usuario ');change('correo','PRUEBA@example.com');change('password','Clave1234'); }
beforeEach(()=>{
  vi.resetAllMocks();
  data={'/api/accounts':{accounts:[account]},'/api/categories':{categories},'/api/subcategories':{subcategories:subs},'/api/transactions':{transactions:[tx,income]},'/api/goals':{goals:[]}};
  auth={user:{id:1,name:'Prueba'},loading:false,isAuthenticated:true,login:vi.fn().mockResolvedValue({}),logout:vi.fn().mockResolvedValue(undefined)};
  useAuth.mockReturnValue(auth);
  mutate=vi.fn().mockRejectedValue(new Error('Peticion no configurada'));
  apiFetch.mockImplementation(async(path,options)=>!options?.method||options.method==='GET'?data[path]:mutate(path,options));
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});

describe('Registro y rutas',()=>{
  it('valida los tres campos antes de llamar a la API',()=>{
    mount(Registro);click('Crear cuenta');
    expect(screen.getByText('Escribe tu nombre.')).toBeInTheDocument();
    expect(screen.getByText('Escribe un correo válido.')).toBeInTheDocument();
    expect(screen.getByText('La contraseña debe tener al menos 8 caracteres.')).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();
  });
  it('registra datos normalizados y vuelve al login',async()=>{
    registration();mutate.mockResolvedValueOnce({});click('Crear cuenta');
    expect(await screen.findByRole('alert')).toHaveTextContent('¡Cuenta creada!');
    expect(mutate).toHaveBeenCalledWith('/api/auth/register',{method:'POST',body:{name:'Usuario',email:'prueba@example.com',password:'Clave1234'}});
    await waitFor(()=>locationIs('/login'),{timeout:3000});
  });
  it('informa correo duplicado',async()=>{
    registration();mutate.mockRejectedValueOnce(err(409,'Duplicado'));click('Crear cuenta');
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe una cuenta con ese correo.');
    expect(screen.getByText('Ese correo ya está registrado.')).toBeInTheDocument();
  });
  it('informa error general del registro',async()=>{
    registration();mutate.mockRejectedValueOnce(err(500,'Error de registro'));click('Crear cuenta');
    expect(await screen.findByRole('alert')).toHaveTextContent('Error de registro');
    expect(screen.getByRole('button',{name:'Crear cuenta'})).toBeEnabled();
  });
  it.each(['/','/ruta-inexistente','/gasto','/historial','/cuentas','/subcategorias','/metas'])('redirige %s al login sin sesion',async path=>{
    useAuth.mockReturnValue({...auth,isAuthenticated:false,user:null});mount(App,path);
    await screen.findByRole('heading',{name:'¡Hola de nuevo!'});locationIs('/login');
  });
  it('permite llegar al formulario de registro',()=>{mount(App,'/registro');expect(screen.getByRole('heading',{name:'Crear cuenta'})).toBeInTheDocument();});
  it('permite recuperar contraseña desde el login',async()=>{
    useAuth.mockReturnValue({...auth,isAuthenticated:false,user:null});mount(App,'/login');click('¿Olvidaste tu contraseña?');
    await waitFor(()=>locationIs('/recuperar-password'));
  });
});

describe('Dashboard: errores, gastos y navegacion',()=>{
  it('muestra la espera de autenticacion',()=>{useAuth.mockReturnValue({...auth,loading:true,isAuthenticated:false});mount(Dashboard);expect(screen.getByText('Verificando sesión...')).toBeInTheDocument();});
  it.each([[401,'Rechazado','Correo o contraseña incorrectos.'],[500,'Servidor no disponible','Servidor no disponible']])('informa error de login %s',async(status,message,expected)=>{
    auth.login.mockRejectedValueOnce(err(status,message));useAuth.mockReturnValue({...auth,isAuthenticated:false,user:null});mount(Dashboard);change('email','prueba@example.com');change('password','Clave1234');click(/Iniciar sesión/);expect(await screen.findByText(expected)).toBeInTheDocument();
  });
  it('valida campos y monto, guarda un gasto y modifica saldo',async()=>{
    await dashboard();submitMovement();expect(screen.getByText('Completa todos los campos para registrar el movimiento.')).toBeInTheDocument();
    fillExpense('0');submitMovement();expect(screen.getByText('El monto debe ser mayor que cero.')).toBeInTheDocument();expect(mutate).not.toHaveBeenCalled();
    change('expense-amount','50');mutate.mockResolvedValueOnce({transaction:{...tx,id:3,description:'Gasto nuevo'},balance:'450.00'});submitMovement();
    expect(await screen.findByText(/¡Gasto registrado!/)).toBeInTheDocument();expect(screen.getByText('Gasto nuevo')).toBeInTheDocument();
    expect(field('movement-account').selectedOptions[0].textContent).toContain('450.00');
  });
  it('informa un gasto rechazado sin insertar movimiento',async()=>{
    await dashboard();fillExpense('600');mutate.mockRejectedValueOnce(err(409,'Saldo insuficiente'));submitMovement();expect(await screen.findByText('Saldo insuficiente')).toBeInTheDocument();expect(screen.queryByText('Gasto nuevo')).not.toBeInTheDocument();
  });
  it('crea una subcategoria desde el formulario de movimientos',async()=>{
    await dashboard();change('expense-category','1');change('new-subcategory','Cafe');mutate.mockResolvedValueOnce({subcategory:{id:3,categoryId:1,name:'Cafe'}});click('Agregar subcategoría');
    expect(await screen.findByText('¡Subcategoría creada!')).toBeInTheDocument();expect(field('movement-subcategory').value).toBe('3');expect(mutate).toHaveBeenCalledWith('/api/subcategories',{method:'POST',body:{categoryId:1,name:'Cafe'}});
    change('new-subcategory','Error');mutate.mockRejectedValueOnce(err(409,'Duplicada'));click('Agregar subcategoría');expect(await screen.findByText('Duplicada')).toBeInTheDocument();
  });
  it('limpia los datos cuando vence la sesion en una operacion',async()=>{
    await dashboard();fillExpense();mutate.mockRejectedValueOnce(err(401,'Sin sesion'));submitMovement();expect(await screen.findByText('Aún no hay movimientos')).toBeInTheDocument();expect(field('movement-account').options.length).toBe(1);
  });
  it('muestra un error al cargar datos',async()=>{
    apiFetch.mockRejectedValueOnce(err(500,'Error de carga'));mount(Dashboard);expect(await screen.findByText('Error de carga')).toBeInTheDocument();
  });
  it('muestra estado vacio sin cuentas ni movimientos',async()=>{
    data['/api/accounts']={accounts:[]};data['/api/transactions']={transactions:[]};mount(Dashboard);
    expect(await screen.findByText('Aún no hay movimientos')).toBeInTheDocument();expect(screen.getByText('Registra una cuenta para guardar movimientos.')).toBeInTheDocument();expect(screen.getByRole('button',{name:/Guardar movimiento/})).toBeDisabled();
  });
  it.each([[/Mis cuentas/,'/cuentas'],[/Mis subcategorías/,'/subcategorias'],[/Mis metas de ahorro/,'/metas']])('navega con el menu %s',async(name,path)=>{await dashboard();click(name);locationIs(path);});
  it('cierra sesion y limpia movimientos',async()=>{await dashboard();click(/Cerrar sesión/);await waitFor(()=>expect(auth.logout).toHaveBeenCalledOnce());expect(await screen.findByText('Aún no hay movimientos')).toBeInTheDocument();});
  it('muestra iconos de las diferentes categorias',async()=>{
    data['/api/transactions']={transactions:['Alimentación','Transporte','Educación','Otros'].map((categoryName,i)=>({...tx,id:10+i,categoryName,description:`Movimiento ${i}`}))};await dashboard();
    expect([...document.querySelectorAll('.expense-category-icon')].map(e=>e.textContent)).toEqual(['♡','↗','▤','✳']);
  });
});

describe('Historial: filtros, edicion y errores',()=>{
  it('filtra por cuenta, categoria, subcategoria y fechas',async()=>{
    await openHistory();
    fireEvent.change(screen.getByLabelText('Cuenta'),{target:{value:account.name}});
    fireEvent.change(screen.getByLabelText('Categoría'),{target:{value:'Comida'}});
    fireEvent.change(screen.getByLabelText('Subcategoría'),{target:{value:'1'}});
    fireEvent.change(screen.getByLabelText('Fecha inicial'),{target:{value:'2026-12-15'}});
    fireEvent.change(screen.getByLabelText('Fecha final'),{target:{value:'2026-12-15'}});
    expect(row()).toBeInTheDocument();expect(screen.queryByRole('row',{name:/Sueldo prueba/})).not.toBeInTheDocument();
    click('Limpiar filtros');expect(screen.getByRole('row',{name:/Sueldo prueba/})).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Fecha final'),{target:{value:'2026-12-13'}});expect(screen.getByText('No hay movimientos que coincidan con los filtros.')).toBeInTheDocument();
  });
  it('valida, edita y consulta nuevamente el historial',async()=>{
    await openEditor();edit('Descripción','');submitEdit();expect(screen.getByRole('alert')).toHaveTextContent('Completa todos los campos');
    edit('Descripción','Compra corregida');edit('Cantidad','0');submitEdit();expect(screen.getByRole('alert')).toHaveTextContent('La cantidad debe ser mayor que cero');
    edit('Tipo de movimiento','income');edit('Cuenta','1');edit('Categoría','2');edit('Subcategoría','2');edit('Fecha','2026-12-16');edit('Descripción','');edit('Cantidad','75.25');
    mutate.mockImplementationOnce(async()=>{data['/api/transactions']={transactions:[{...income,id:1,description:'',amount:'75.25',date:'2026-12-16'}]};return {};});submitEdit();
    await waitFor(()=>expect(document.querySelector('.form-edicion')).toBeNull());expect(mutate).toHaveBeenCalledWith('/api/transactions/1',{method:'PUT',body:{type:'income',amount:'75.25',date:'2026-12-16',description:'',categoryId:2,subcategoryId:2,accountId:1}});expect(screen.queryByRole('row',{name:/Compra prueba/})).not.toBeInTheDocument();
  });
  it('cancela la edicion sin guardar',async()=>{await openEditor();edit('Descripción','No guardar');fireEvent.click(editor().getByRole('button',{name:'Cancelar'}));expect(document.querySelector('.form-edicion')).toBeNull();expect(row()).toBeInTheDocument();expect(mutate).not.toHaveBeenCalled();});
  it('maneja errores al editar',async()=>{await openEditor();mutate.mockRejectedValueOnce(err(409,'Saldo insuficiente'));submitEdit();expect(await screen.findByRole('alert')).toHaveTextContent('Saldo insuficiente');expect(document.querySelector('.form-edicion')).not.toBeNull();});
  it('redirige al login cuando editar devuelve 401',async()=>{await openEditor();mutate.mockRejectedValueOnce(err(401,'Sin sesion'));submitEdit();await waitFor(()=>locationIs('/login'));});
  it('permite cancelar el borrado y muestra un error si falla',async()=>{
    await openHistory();const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);const remove=()=>fireEvent.click(within(row()).getByRole('button',{name:'Eliminar'}));remove();expect(mutate).not.toHaveBeenCalled();expect(confirm).toHaveBeenCalled();mutate.mockRejectedValueOnce(err(409,'No se puede eliminar'));remove();expect(await screen.findByRole('alert')).toHaveTextContent('No se puede eliminar');expect(row()).toBeInTheDocument();
  });
  it('elimina un movimiento que se esta editando y cierra el editor',async()=>{await openEditor();vi.spyOn(window,'confirm').mockReturnValue(true);mutate.mockImplementationOnce(async()=>{data['/api/transactions']={transactions:[income]};return {};});fireEvent.click(within(row()).getByRole('button',{name:'Eliminar'}));await waitFor(()=>expect(document.querySelector('.form-edicion')).toBeNull());expect(screen.queryByRole('row',{name:/Compra prueba/})).not.toBeInTheDocument();});
  it('redirige al login cuando eliminar devuelve 401',async()=>{await openHistory();vi.spyOn(window,'confirm').mockReturnValue(true);mutate.mockRejectedValueOnce(err(401,'Sin sesion'));fireEvent.click(within(row()).getByRole('button',{name:'Eliminar'}));await waitFor(()=>locationIs('/login'));});
  it('maneja errores de carga',async()=>{apiFetch.mockRejectedValueOnce(err(500,'Error de historial'));mount(Historial);expect(await screen.findByRole('alert')).toHaveTextContent('Error de historial');expect(screen.getByText('No fue posible cargar tus movimientos.')).toBeInTheDocument();});
  it('redirige cuando la carga devuelve 401',async()=>{apiFetch.mockRejectedValueOnce(err(401,'Sin sesion'));mount(Historial);await waitFor(()=>locationIs('/login'));});
  it('acepta lista directa y muestra datos historicos incompletos',async()=>{data['/api/transactions']=[{id:99,type:'income',date:'fecha invalida'}, {type:'expense',date:null}];mount(Historial);expect(await screen.findByText('fecha invalida')).toBeInTheDocument();expect(screen.getAllByRole('row')).toHaveLength(3);});
});

describe('Validaciones adicionales de gestion',()=>{
  it('cuentas: rechaza saldo negativo y fallo de guardado',async()=>{mount(Cuentas);await screen.findByRole('heading',{name:account.name});change('nombreCuenta','Nueva');change('saldoCuenta','-1');fireEvent.submit(document.querySelector('form'));expect(screen.getByText('El saldo inicial no puede ser negativo.')).toBeInTheDocument();change('saldoCuenta','10');mutate.mockRejectedValueOnce(new Error('Error cuenta'));click('Agregar cuenta');expect(await screen.findByText('Error cuenta')).toBeInTheDocument();});
  it('cuentas: muestra vacio y recarga tras crear sin objeto',async()=>{data['/api/accounts']={};mount(Cuentas);await screen.findByText('Todavía no tienes cuentas registradas.');change('nombreCuenta','Nueva');mutate.mockImplementationOnce(async()=>{data['/api/accounts']={accounts:[{...account,name:'Nueva'}]};return {};});click('Agregar cuenta');expect(await screen.findByRole('heading',{name:'Nueva'})).toBeInTheDocument();});
  it('subcategorias: recarga tras guardar y maneja errores',async()=>{mount(Subcategorias);await screen.findByRole('heading',{name:'Despensa'});change('categoriaSubcategoria','1');change('nombreSubcategoria','Nueva');mutate.mockImplementationOnce(async()=>{data['/api/subcategories']={subcategories:[{id:3,categoryId:99,name:'Nueva'}]};return {};});click('Agregar subcategoría');expect(await screen.findByText('Categoría no identificada')).toBeInTheDocument();change('nombreSubcategoria','Otra');mutate.mockRejectedValueOnce(new Error('Error subcategoria'));click('Agregar subcategoría');expect(await screen.findByText('Error subcategoria')).toBeInTheDocument();});
  it('subcategorias: informa un fallo de carga',async()=>{apiFetch.mockRejectedValueOnce(new Error('Error carga subcategorias'));mount(Subcategorias);expect(await screen.findByText('Error carga subcategorias')).toBeInTheDocument();});
  it('metas: valida objetivo y aportacion, muestra errores de API',async()=>{data['/api/goals']={goals:[goal]};mount(Metas);await screen.findByRole('heading',{name:goal.name});expect(screen.getByText('Fecha límite: 30/12/2026')).toBeInTheDocument();change('nombreMeta','Otra meta');change('objetivoMeta','0');fireEvent.submit(document.querySelector('form'));expect(screen.getByText('El objetivo debe ser mayor que cero.')).toBeInTheDocument();change('objetivoMeta','100');change('cuentaMeta','1');change('fechaMeta','2026-12-30');mutate.mockRejectedValueOnce(new Error('Error meta'));click('Crear meta');expect(await screen.findByText('Error meta')).toBeInTheDocument();click('Aportar');expect(screen.getByText('Escribe una cantidad válida para aportar.')).toBeInTheDocument();change('aporte-1','100');mutate.mockRejectedValueOnce(new Error('Error aporte'));click('Aportar');expect(await screen.findByText('Error aporte')).toBeInTheDocument();});
  it('metas: muestra meta completada y ausencia de cuentas',async()=>{data['/api/accounts']={};data['/api/goals']={goals:[{...goal,completed:true,progressPercent:100,accountName:null,savedAmount:'500.00',remainingAmount:'0.00'}]};mount(Metas);expect(await screen.findByText('Completada')).toBeInTheDocument();expect(screen.getByText('Cuenta no disponible')).toBeInTheDocument();expect(screen.getByRole('button',{name:'Crear meta'})).toBeDisabled();expect(screen.queryByRole('button',{name:'Aportar'})).not.toBeInTheDocument();});
  it('metas: muestra error de carga',async()=>{apiFetch.mockRejectedValueOnce(new Error('Error carga metas'));mount(Metas);expect(await screen.findByText('Error carga metas')).toBeInTheDocument();});
});
