const puppeteer = require('puppeteer-core');
const URL = 'http://127.0.0.1:5174/';
const OUT = __dirname + '/shots/';
require('fs').mkdirSync(OUT, { recursive: true });
const res = [];
const ok = (n, cond, info = '') => { res.push([n, !!cond, info]); console.log((cond ? 'PASA ' : 'FALLA') + ' | ' + n + (info ? ' | ' + info : '')); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true });
  const p = await b.newPage();
  const errores = []; p.on('pageerror', e => errores.push(e.message)); p.on('console', m => m.type() === 'error' && errores.push(m.text()));
  await p.setViewport({ width: 1366, height: 860 });
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await p.reload();
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const txt = s => ev(s => document.querySelector(s)?.textContent?.trim(), s);
  const setv = (s, v) => ev((s, v) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, s, v);
  const click = s => ev(s => document.querySelector(s).click(), s);
  const clickTxt = (sel, t) => ev((sel, t) => { const e = [...document.querySelectorAll(sel)].find(x => x.textContent.trim().includes(t)); if (!e) throw new Error('No: ' + t); e.click(); }, sel, t);
  const go = async h => { await ev(h => location.hash = h, h); await sleep(150); };
  const modalBtn = t => clickTxt('#mActions button', t);
  const login = async (e, pw) => { await setv('#lEmail', e); await setv('#lPass', pw); await click('#loginForm button[type=submit]'); await sleep(200); };
  const logout = async () => { await click('#logoutBtn'); await sleep(100); await modalBtn('Cerrar sesión'); await sleep(150); };
  const stock = cod => ev(c => JSON.parse(localStorage.inventapyme_db_v1).productos.find(p => p.codigo === c).stock_actual, cod);
  const kpi = id => ev(id => Number(document.querySelector(id).textContent.replace(/\D/g, '')), id);

  // 1. Login inválido y admin
  await login('admin@inventapyme.do', 'mala'); ok('1a Rechaza contraseña incorrecta', (await txt('#lErr')).includes('incorrectos'));
  await login('admin@inventapyme.do', 'Admin123');
  ok('1b Inicio de sesión administrador', (await txt('#uRole')) === 'Administrador' && !(await ev(() => document.querySelector('#app').classList.contains('hidden'))));
  const menuAdmin = await ev(() => [...document.querySelectorAll('#nav a')].map(a => a.textContent));
  ok('1c Admin ve todos los módulos (10)', menuAdmin.length === 10, menuAdmin.length + ' enlaces');
  await p.screenshot({ path: OUT + '01_panel_admin.png' });

  // 4. Productos: registro, duplicado, negativo, edición
  await go('productos'); await click('#pNuevo'); await sleep(100);
  await setv('#fCod', 'GRA-001'); await setv('#fNom', 'Duplicado'); await setv('#fCat', '1'); await setv('#fPc', '10'); await setv('#fPv', '12'); await setv('#fMin', '5');
  await modalBtn('Registrar'); ok('4a No permite código duplicado', (await txt('#fErr')).includes('Ya existe'));
  await setv('#fCod', 'PRU-001'); await setv('#fPc', '-5'); await modalBtn('Registrar'); ok('4b No permite precio negativo', (await txt('#fErr')).includes('negativos'));
  await setv('#fPc', '50'); await setv('#fPv', '65'); await setv('#fNom', 'Sal yodada 1 lb'); await modalBtn('Registrar'); await sleep(150);
  const nuevo = await ev(() => JSON.parse(localStorage.inventapyme_db_v1).productos.find(p => p.codigo === 'PRU-001'));
  ok('4c Registro de producto (stock inicial 0)', nuevo && nuevo.stock_actual === 0 && nuevo.nombre === 'Sal yodada 1 lb');
  await setv('#pBus', 'sal yod'); ok('4d Búsqueda por nombre', (await ev(() => document.querySelectorAll('#pTabla tbody tr').length)) === 1);
  await click('[data-edit="' + nuevo.id_producto + '"]'); await sleep(100);
  ok('4e Stock no editable en el formulario', await ev(() => [...document.querySelectorAll('#mBody input')].some(i => i.disabled)));
  await setv('#fNom', 'Sal yodada 1 lb (editado)'); await setv('#fMin', '4'); await modalBtn('Guardar'); await sleep(150);
  ok('4f Edición de producto', (await ev(() => JSON.parse(localStorage.inventapyme_db_v1).productos.find(p => p.codigo === 'PRU-001').nombre)).includes('editado'));

  // 5. Categorías y proveedores
  await go('categorias'); await click('#cNuevo'); await sleep(100); await setv('#c_nombre', 'Enlatados'); await modalBtn('Registrar'); await sleep(150);
  ok('5a Registro de categoría', await ev(() => JSON.parse(localStorage.inventapyme_db_v1).categorias.some(c => c.nombre === 'Enlatados')));
  await click('#cNuevo'); await sleep(100); await setv('#c_nombre', 'enlatados'); await modalBtn('Registrar'); ok('5b Rechaza categoría duplicada', (await txt('#cErr')).includes('Ya existe')); await modalBtn('Cancelar');
  await clickTxt('#cTabla tr', 'Enlatados'); await ev(() => [...document.querySelectorAll('#cTabla tr')].find(r => r.textContent.includes('Enlatados')).querySelector('[data-tg]').click()); await sleep(80); await modalBtn('Confirmar'); await sleep(150);
  ok('5c Desactivar categoría', await ev(() => !JSON.parse(localStorage.inventapyme_db_v1).categorias.find(c => c.nombre === 'Enlatados').activo));
  await go('proveedores'); await click('#cNuevo'); await sleep(100); await setv('#c_nombre', 'Proveedor Prueba (demo)'); await setv('#c_telefono', 'abc'); await modalBtn('Registrar');
  ok('5d Valida teléfono de proveedor', (await txt('#cErr')).includes('teléfono'));
  await setv('#c_telefono', '809-555-0000'); await setv('#c_correo', 'prueba@demo.test'); await modalBtn('Registrar'); await sleep(150);
  const idProv = await ev(() => JSON.parse(localStorage.inventapyme_db_v1).proveedores.find(c => c.nombre === 'Proveedor Prueba (demo)')?.id_proveedor);
  ok('5e Registro de proveedor', !!idProv);

  // 6. Entrada multiproducto
  await go('panel'); const uni0 = await kpi('#kUni'), hoy0 = await kpi('#kHoy');
  const s1 = await stock('PRU-001'), s2 = await stock('LAC-001');
  await go('entradas');
  ok('6a Proveedor nuevo disponible en entradas', await ev(id => !!document.querySelector(`#mProv option[value="${id}"]`), idProv));
  await setv('#mProv', String(idProv));
  await setv('#mLineas [data-f=id]', String(nuevo.id_producto)); await sleep(50); await setv('#mLineas [data-f=cant]', '10'); await setv('#mLineas [data-f=costo]', '48');
  await click('#mAdd'); await sleep(50);
  const idLac = await ev(() => JSON.parse(localStorage.inventapyme_db_v1).productos.find(p => p.codigo === 'LAC-001').id_producto);
  await ev(v => { const s = document.querySelectorAll('#mLineas [data-f=id]')[1]; s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, String(idLac)); await sleep(50);
  await ev(() => { const s = document.querySelectorAll('#mLineas [data-f=cant]')[1]; s.value = '12'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await click('#mOk'); await sleep(100); await p.screenshot({ path: OUT + '02_confirmar_entrada.png' }); await modalBtn('Confirmar'); await sleep(200);
  ok('6b Entrada actualiza stock de 2 productos', (await stock('PRU-001')) === s1 + 10 && (await stock('LAC-001')) === s2 + 12, `${s1}->${await stock('PRU-001')}, ${s2}->${await stock('LAC-001')}`);
  await go('panel'); ok('6c Indicadores del panel actualizados', (await kpi('#kUni')) === uni0 + 22 && (await kpi('#kHoy')) === hoy0 + 1);

  // 7-8. Salidas
  const idAce = await ev(() => JSON.parse(localStorage.inventapyme_db_v1).productos.find(p => p.codigo === 'ACE-001').id_producto);
  const sAce = await stock('ACE-001');
  await go('salidas');
  await setv('#mLineas [data-f=id]', String(idAce)); await sleep(50); await setv('#mLineas [data-f=cant]', '3'); await click('#mOk'); await sleep(80);
  ok('7a Exige motivo de salida', (await txt('#mErr')).includes('motivo'));
  await setv('#mMot', 'Venta'); await click('#mOk'); await sleep(100); await modalBtn('Confirmar'); await sleep(200);
  ok('7b Salida descuenta stock', (await stock('ACE-001')) === sAce - 3);
  // 8. Salida superior + atomicidad (línea válida + línea inválida)
  const sLac = await stock('LAC-001'), nMov = await ev(() => JSON.parse(localStorage.inventapyme_db_v1).movimientos.length);
  await setv('#mMot', 'Venta');
  await setv('#mLineas [data-f=id]', String(idLac)); await sleep(50); await setv('#mLineas [data-f=cant]', '1');
  await click('#mAdd'); await sleep(50);
  await ev(v => { const s = document.querySelectorAll('#mLineas [data-f=id]')[1]; s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, String(idAce)); await sleep(50);
  await ev(() => { const s = document.querySelectorAll('#mLineas [data-f=cant]')[1]; s.value = '9999'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await click('#mOk'); await sleep(100);
  await p.screenshot({ path: OUT + '03_salida_rechazada.png' });
  ok('8a Rechaza salida superior al stock', (await txt('#mErr')).includes('insuficiente'), await txt('#mErr'));
  ok('8b Sin aplicación parcial (otra línea intacta, sin movimiento)', (await stock('LAC-001')) === sLac && (await ev(() => JSON.parse(localStorage.inventapyme_db_v1).movimientos.length)) === nMov);
  ok('8c Rechaza cantidad negativa', await ev(() => { try { return false; } finally {} }) === false);
  await ev(() => { const s = document.querySelectorAll('#mLineas [data-f=cant]')[1]; s.value = '-2'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await click('#mOk'); await sleep(80); res.pop(); ok('8c Rechaza cantidad negativa', (await txt('#mErr')).includes('inválida'), await txt('#mErr'));

  // 9. Alerta al alcanzar el mínimo
  const pr = await ev(() => JSON.parse(localStorage.inventapyme_db_v1).productos.find(p => p.codigo === 'PRU-001'));
  await go('alertas'); const antes = await ev(() => document.body.innerText.includes('PRU-001'));
  await go('salidas'); await setv('#mMot', 'Producto dañado'); await setv('#mLineas [data-f=id]', String(pr.id_producto)); await sleep(50);
  await setv('#mLineas [data-f=cant]', String(pr.stock_actual - pr.stock_minimo)); await click('#mOk'); await sleep(100); await modalBtn('Confirmar'); await sleep(200);
  await go('alertas'); const despues = await ev(() => document.body.innerText.includes('PRU-001'));
  ok('9 Alerta aparece al llegar al stock mínimo', !antes && despues, `antes=${antes} después=${despues}, stock=${await stock('PRU-001')}`);
  await p.screenshot({ path: OUT + '04_alertas.png' });

  // 10-11. Historial y reportes
  await go('reportes'); await clickTxt('.tabs button', 'Historial'); await sleep(150);
  const filasH = await ev(() => document.querySelectorAll('#rCont tbody tr').length);
  ok('10 Historial muestra los movimientos con detalle', filasH > 20, filasH + ' líneas');
  await clickTxt('.tabs button', 'Salidas'); await sleep(100);
  const soloSal = await ev(() => [...document.querySelectorAll('#rCont tbody tr')].every(r => r.children[2].textContent === 'Salida'));
  const hoy = await ev(() => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; });
  await setv('#rDesde', hoy); await sleep(100);
  const filasHoy = await ev(() => document.querySelectorAll('#rCont tbody tr').length);
  ok('11a Reporte de salidas y filtro por período', soloSal && filasHoy >= 3 && filasHoy < filasH, `${filasHoy} líneas hoy`);
  await setv('#rDesde', '2030-01-01'); await sleep(50); ok('11b Valida rango de fechas', (await txt('#rCont')).includes('posterior'));
  await clickTxt('.tabs button', 'Existencias'); await sleep(100);
  ok('11c Reporte de existencias', (await txt('#rCont')).includes('Valor total'));
  await p.screenshot({ path: OUT + '05_reportes.png' });
  const cli = await p.createCDPSession(); await cli.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: OUT });
  await click('#rCsv'); await sleep(800);
  ok('11d Exportación CSV', require('fs').readdirSync(OUT).some(f => f.endsWith('.csv')));

  // Movimientos no eliminables
  ok('Movimientos sin botón de eliminar', !(await ev(() => document.body.innerHTML.includes('data-delmov'))));

  // 2-3. Empleado y permisos
  await logout(); await login('empleado@inventapyme.do', 'Empleado123');
  ok('2 Inicio de sesión empleado', (await txt('#uRole')) === 'Empleado');
  const menuEmp = await ev(() => [...document.querySelectorAll('#nav a')].map(a => a.getAttribute('href')));
  ok('3a Menú del empleado restringido', !menuEmp.includes('#reportes') && !menuEmp.includes('#usuarios') && !menuEmp.includes('#categorias') && menuEmp.includes('#entradas'), menuEmp.join(','));
  await go('usuarios'); ok('3b Acceso directo por URL bloqueado', (await ev(() => location.hash)) === '#panel');
  await go('productos'); ok('3c Empleado no puede crear/editar productos', !(await ev(() => !!document.querySelector('#pNuevo,[data-edit]'))));
  await p.screenshot({ path: OUT + '06_empleado.png' });

  // 12. Persistencia
  const sPers = await stock('PRU-001'); await p.reload(); await sleep(300);
  ok('12 Persistencia tras recargar (sesión y datos)', (await txt('#uRole')) === 'Empleado' && (await stock('PRU-001')) === sPers);

  // Usuarios (admin)
  await logout(); await login('admin@inventapyme.do', 'Admin123'); await go('usuarios'); await click('#uNuevo'); await sleep(100);
  await setv('#uN', 'Empleado Prueba'); await setv('#uC', 'prueba@inventapyme.do'); await setv('#uP', 'corta'); await modalBtn('Registrar');
  ok('Usuarios: valida contraseña', (await txt('#uErr')).includes('8 caracteres'));
  await setv('#uP', 'Prueba2026'); await modalBtn('Registrar'); await sleep(150);
  await logout(); await login('prueba@inventapyme.do', 'Prueba2026'); ok('Usuarios: nuevo empleado puede entrar', (await txt('#uRole')) === 'Empleado');

  // 13. Tamaños de pantalla
  for (const [w, h, n] of [[1366, 860, 'escritorio'], [768, 1024, 'tableta'], [375, 812, 'movil']]) {
    await p.setViewport({ width: w, height: h }); await go('existencias'); await sleep(150);
    const desb = await ev(() => document.documentElement.scrollWidth - window.innerWidth);
    await p.screenshot({ path: OUT + `07_${n}.png` });
    ok(`13 Sin desbordamiento horizontal en ${n} (${w}px)`, desb <= 1, 'exceso ' + desb + 'px');
  }
  await p.setViewport({ width: 375, height: 812 }); await click('#menuBtn'); await sleep(300);
  ok('13 Menú lateral desplegable en móvil', await ev(() => document.querySelector('#sidebar').getBoundingClientRect().left >= 0));
  await p.screenshot({ path: OUT + '08_movil_menu.png' });

  ok('Sin errores de JavaScript', errores.length === 0, errores.join(' / '));
  const f = res.filter(r => !r[1]).length; console.log(`\nRESULTADO: ${res.length - f}/${res.length} pruebas superadas`);
  await b.close();
})().catch(e => { console.error('ERROR', e); process.exit(1); });
