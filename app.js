/* InventaPyme — Prototipo del sistema de gestión de inventarios (Capítulo V, Proyecto Final ITLA 3-2026).
 * Persistencia: localStorage del navegador, con la misma estructura de las seis tablas propuestas para
 * SQL Server: Usuarios, Categorias, Proveedores, Productos, Movimientos y Detalle_Movimiento.
 * Todos los datos iniciales son de DEMOSTRACIÓN y no corresponden a ninguna empresa real. */
'use strict';

const STORE_KEY = 'inventapyme_db_v1';
const SESSION_KEY = 'inventapyme_sesion';

/* ---------- Datos de demostración ---------- */
function seed() {
  const hoy = new Date();
  const dias = n => { const d = new Date(hoy); d.setDate(d.getDate() - n); d.setHours(9 + (n % 7), 15, 0, 0); return d.toISOString(); };
  const db = {
    usuarios: [
      { id_usuario: 1, nombre: 'Ana Administradora (demo)', correo: 'admin@inventapyme.do', contrasena: 'Admin123', rol: 'Administrador', activo: true },
      { id_usuario: 2, nombre: 'Luis Empleado (demo)', correo: 'empleado@inventapyme.do', contrasena: 'Empleado123', rol: 'Empleado', activo: true },
    ],
    categorias: [
      { id_categoria: 1, nombre: 'Granos y cereales', descripcion: 'Arroz, habichuelas, avena', activo: true },
      { id_categoria: 2, nombre: 'Aceites y grasas', descripcion: 'Aceites de cocina y mantequillas', activo: true },
      { id_categoria: 3, nombre: 'Lácteos', descripcion: 'Leche, quesos, yogures', activo: true },
      { id_categoria: 4, nombre: 'Endulzantes', descripcion: 'Azúcar y similares', activo: true },
      { id_categoria: 5, nombre: 'Bebidas', descripcion: 'Agua, jugos, refrescos', activo: true },
      { id_categoria: 6, nombre: 'Limpieza', descripcion: 'Detergentes y desinfectantes', activo: true },
    ],
    proveedores: [
      { id_proveedor: 1, nombre: 'Distribuidora Ejemplo A (demo)', rnc: '000-00001-1', telefono: '809-000-0001', correo: 'ventas@ejemplo-a.test', direccion: 'Santo Domingo Este', activo: true },
      { id_proveedor: 2, nombre: 'Lácteos Ejemplo B (demo)', rnc: '000-00002-2', telefono: '809-000-0002', correo: 'pedidos@ejemplo-b.test', direccion: 'Santo Domingo Este', activo: true },
      { id_proveedor: 3, nombre: 'Mayorista Ejemplo C (demo)', rnc: '000-00003-3', telefono: '829-000-0003', correo: 'info@ejemplo-c.test', direccion: 'Distrito Nacional', activo: true },
    ],
    productos: [],
    movimientos: [],
    detalle_movimiento: [],
    seq: {},
  };
  const P = (codigo, nombre, cat, prov, pc, pv, min) => ({ codigo, nombre, descripcion: '', id_categoria: cat, id_proveedor: prov, precio_compra: pc, precio_venta: pv, stock_actual: 0, stock_minimo: min, activo: true });
  [
    P('GRA-001', 'Arroz selecto 5 lb', 1, 1, 160, 195, 15),
    P('GRA-002', 'Habichuelas rojas 1 lb', 1, 1, 55, 70, 20),
    P('GRA-003', 'Avena en hojuelas 400 g', 1, 3, 75, 95, 10),
    P('ACE-001', 'Aceite de soya 1 L', 2, 3, 180, 225, 12),
    P('ACE-002', 'Mantequilla 1 lb', 2, 2, 140, 175, 8),
    P('LAC-001', 'Leche entera 1 L', 3, 2, 70, 90, 24),
    P('LAC-002', 'Queso de freír 1 lb', 3, 2, 190, 240, 6),
    P('END-001', 'Azúcar crema 5 lb', 4, 1, 150, 185, 10),
    P('BEB-001', 'Agua purificada 1 galón', 5, 3, 45, 65, 20),
    P('LIM-001', 'Detergente en polvo 1 kg', 6, null, 110, 140, 8),
  ].forEach((p, i) => db.productos.push({ id_producto: i + 1, ...p }));
  db.seq = { usuarios: 2, categorias: 6, proveedores: 3, productos: 10, movimientos: 0, detalle_movimiento: 0 };

  // Historial inicial generado con la misma lógica transaccional que usa la aplicación.
  const ent = (f, prov, lineas) => aplicarMovimiento(db, { tipo: 'Entrada', fecha: f, id_usuario: 1, id_proveedor: prov, motivo: 'Compra a proveedor', observacion: 'Carga inicial de demostración' }, lineas);
  const sal = (f, motivo, lineas, u = 2) => aplicarMovimiento(db, { tipo: 'Salida', fecha: f, id_usuario: u, id_proveedor: null, motivo, observacion: '' }, lineas);
  ent(dias(6), 1, [[1, 40, 160], [2, 50, 55], [8, 30, 150], [10, 15, 110]]);
  ent(dias(6), 2, [[5, 20, 140], [6, 60, 70], [7, 15, 190]]);
  ent(dias(5), 3, [[3, 25, 75], [4, 30, 180], [9, 40, 45]]);
  sal(dias(4), 'Venta', [[1, 12, 160], [6, 20, 70], [4, 8, 180]]);
  sal(dias(3), 'Venta', [[2, 18, 55], [8, 14, 150], [9, 15, 45]]);
  sal(dias(2), 'Producto dañado', [[6, 3, 70]]);
  sal(dias(1), 'Venta', [[1, 16, 160], [7, 9, 190], [6, 20, 70], [4, 10, 180]]);
  sal(dias(1), 'Producto vencido', [[5, 4, 140]]);
  sal(dias(0), 'Venta', [[2, 15, 55], [3, 6, 75], [10, 7, 110]], 1);
  return db;
}

/* ---------- Capa de datos ---------- */
let DB;
function load() {
  try { const raw = localStorage.getItem(STORE_KEY); if (raw) return JSON.parse(raw); } catch (e) { /* datos corruptos: se regeneran */ }
  const db = seed(); localStorage.setItem(STORE_KEY, JSON.stringify(db)); return db;
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); }
function nextId(db, t) { return (db.seq[t] = (db.seq[t] || 0) + 1); }

/* Transacción: los cambios se aplican sobre una copia; solo si todo es válido se reemplaza la base.
 * Si ocurre cualquier error, la base original queda intacta (no hay operaciones parciales). */
function transaccion(fn) {
  const copia = JSON.parse(JSON.stringify(DB));
  const r = fn(copia);
  if (copia.productos.some(p => p.stock_actual < 0)) throw new Error('La operación dejaría existencias negativas.');
  DB = copia; save();
  return r;
}

/* Registra un movimiento (Entrada o Salida) con su detalle y actualiza el stock. lineas: [id_producto, cantidad, costo] */
function aplicarMovimiento(db, cab, lineas) {
  if (!lineas.length) throw new Error('Agregue al menos un producto.');
  const vistos = new Set();
  for (const [idp, cant, costo] of lineas) {
    const p = db.productos.find(x => x.id_producto === idp);
    if (!p) throw new Error('Hay una línea sin producto seleccionado.');
    if (vistos.has(idp)) throw new Error(`El producto ${p.codigo} está repetido en la lista.`);
    vistos.add(idp);
    if (!Number.isInteger(cant) || cant <= 0) throw new Error(`Cantidad inválida para ${p.codigo}: debe ser un entero mayor que cero.`);
    if (!(costo >= 0)) throw new Error(`Costo unitario inválido para ${p.codigo}.`);
    if (cab.tipo === 'Salida' && cant > p.stock_actual) throw new Error(`Stock insuficiente de ${p.nombre}: disponible ${p.stock_actual}, solicitado ${cant}.`);
  }
  const id_movimiento = nextId(db, 'movimientos');
  db.movimientos.push({ id_movimiento, ...cab, estado: 'Confirmado' });
  for (const [idp, cant, costo] of lineas) {
    const p = db.productos.find(x => x.id_producto === idp);
    p.stock_actual += cab.tipo === 'Entrada' ? cant : -cant;
    if (cab.tipo === 'Entrada') p.precio_compra = costo; // último costo de compra
    db.detalle_movimiento.push({ id_detalle: nextId(db, 'detalle_movimiento'), id_movimiento, id_producto: idp, cantidad: cant, costo_unitario: costo });
  }
  return id_movimiento;
}

/* ---------- Utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => 'RD$ ' + Number(n || 0).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtFecha = iso => new Date(iso).toLocaleString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const ymd = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const cat = id => DB.categorias.find(c => c.id_categoria === id);
const prov = id => DB.proveedores.find(p => p.id_proveedor === id);
const prod = id => DB.productos.find(p => p.id_producto === id);
const usr = id => DB.usuarios.find(u => u.id_usuario === id);
const bajo = p => p.activo && p.stock_actual <= p.stock_minimo;
const detalles = idm => DB.detalle_movimiento.filter(d => d.id_movimiento === idm);
const unidadesMov = m => detalles(m.id_movimiento).reduce((a, d) => a + d.cantidad, 0);
const totalMov = m => detalles(m.id_movimiento).reduce((a, d) => a + d.cantidad * d.costo_unitario, 0);

function toast(msg, tipo = 'ok') {
  const t = document.createElement('div'); t.className = 'toast ' + (tipo === 'error' ? 'error' : ''); t.textContent = msg;
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), 4200);
}
function modal(titulo, html, botones) {
  $('#mTitle').textContent = titulo; $('#mBody').innerHTML = html;
  const acts = $('#mActions'); acts.innerHTML = '';
  botones.forEach(b => { const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.textContent = b.text; el.onclick = () => { if (b.onClick) { if (b.onClick() === false) return; } cerrarModal(); }; acts.appendChild(el); });
  $('#modal').classList.remove('hidden');
  const f = $('#mBody').querySelector('input,select'); if (f) f.focus();
}
const cerrarModal = () => $('#modal').classList.add('hidden');
const confirmar = (titulo, html, textoOk, cls, onOk) => modal(titulo, html, [{ text: 'Cancelar', cls: 'ghost' }, { text: textoOk, cls, onClick: onOk }]);

/* ---------- Sesión y permisos ---------- */
let usuario = null;
const MENU = [
  { sec: 'General' },
  { id: 'panel', t: 'Panel principal', ic: '▦', roles: ['Administrador', 'Empleado'] },
  { sec: 'Catálogo' },
  { id: 'productos', t: 'Productos', ic: '◫', roles: ['Administrador', 'Empleado'] },
  { id: 'categorias', t: 'Categorías', ic: '⌗', roles: ['Administrador'] },
  { id: 'proveedores', t: 'Proveedores', ic: '⛟', roles: ['Administrador'] },
  { sec: 'Operaciones' },
  { id: 'entradas', t: 'Registrar entrada', ic: '↓', roles: ['Administrador', 'Empleado'] },
  { id: 'salidas', t: 'Registrar salida', ic: '↑', roles: ['Administrador', 'Empleado'] },
  { sec: 'Consultas' },
  { id: 'existencias', t: 'Existencias', ic: '☰', roles: ['Administrador', 'Empleado'] },
  { id: 'alertas', t: 'Alertas de stock', ic: '⚠', roles: ['Administrador', 'Empleado'] },
  { id: 'reportes', t: 'Reportes', ic: '▤', roles: ['Administrador'] },
  { sec: 'Administración', roles: ['Administrador'] },
  { id: 'usuarios', t: 'Usuarios', ic: '☺', roles: ['Administrador'] },
];
const puede = id => { const m = MENU.find(x => x.id === id); return m && m.roles.includes(usuario.rol); };
const esAdmin = () => usuario && usuario.rol === 'Administrador';

function iniciar() {
  const idS = Number(sessionStorage.getItem(SESSION_KEY));
  const u = idS && usr(idS);
  if (u && u.activo) { usuario = u; mostrarApp(); } else mostrarLogin();
}
function mostrarLogin() { $('#app').classList.add('hidden'); $('#login').classList.remove('hidden'); $('#lEmail').focus(); }
function mostrarApp() {
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  $('#uName').textContent = usuario.nombre; $('#uRole').textContent = usuario.rol;
  router();
}
$('#loginForm').addEventListener('submit', e => {
  e.preventDefault();
  const correo = $('#lEmail').value.trim().toLowerCase(), pass = $('#lPass').value;
  if (!correo || !pass) { $('#lErr').textContent = 'Ingrese el correo y la contraseña.'; return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) { $('#lErr').textContent = 'El formato del correo no es válido.'; return; }
  const u = DB.usuarios.find(x => x.correo.toLowerCase() === correo);
  if (!u || u.contrasena !== pass) { $('#lErr').textContent = 'Correo o contraseña incorrectos.'; return; }
  if (!u.activo) { $('#lErr').textContent = 'Este usuario está desactivado. Contacte al administrador.'; return; }
  $('#lErr').textContent = ''; $('#lPass').value = '';
  usuario = u; sessionStorage.setItem(SESSION_KEY, u.id_usuario);
  location.hash = '#panel'; mostrarApp(); toast(`Bienvenido/a, ${u.nombre}`);
});
document.querySelectorAll('.cred').forEach(b => b.addEventListener('click', () => { $('#lEmail').value = b.dataset.e; $('#lPass').value = b.dataset.p; }));
$('#logoutBtn').onclick = () => confirmar('Cerrar sesión', '<p>¿Desea cerrar la sesión actual?</p>', 'Cerrar sesión', 'primary', () => {
  sessionStorage.removeItem(SESSION_KEY); usuario = null; location.hash = ''; mostrarLogin();
});
$('#menuBtn').onclick = () => { $('#sidebar').classList.add('open'); $('#backdrop').classList.remove('hidden'); };
$('#backdrop').onclick = cerrarMenu;
function cerrarMenu() { $('#sidebar').classList.remove('open'); $('#backdrop').classList.add('hidden'); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') cerrarModal(); });
window.addEventListener('hashchange', () => usuario && router());

function pintarMenu(actual) {
  const nAlertas = DB.productos.filter(bajo).length;
  $('#nav').innerHTML = MENU.filter(m => m.sec ? (!m.roles || m.roles.includes(usuario.rol)) : m.roles.includes(usuario.rol)).map(m => m.sec
    ? `<div class="nav-sec">${m.sec}</div>`
    : `<a href="#${m.id}" class="${m.id === actual ? 'active' : ''}"><span class="ic">${m.ic}</span>${m.t}${m.id === 'alertas' && nAlertas ? `<span class="badge">${nAlertas}</span>` : ''}</a>`).join('');
}

function router() {
  let id = location.hash.slice(1) || 'panel';
  if (!VISTAS[id]) id = 'panel';
  if (!puede(id)) { toast('Acceso denegado: su rol no tiene permiso para este módulo.', 'error'); id = 'panel'; history.replaceState(null, '', '#panel'); }
  pintarMenu(id); cerrarMenu();
  $('#pageTitle').textContent = MENU.find(m => m.id === id).t;
  VISTAS[id]();
  window.scrollTo(0, 0);
}
const refrescar = () => router();

/* ---------- Vistas ---------- */
const VISTAS = {};

VISTAS.panel = () => {
  const activos = DB.productos.filter(p => p.activo);
  const hoy = ymd(new Date());
  const movHoy = DB.movimientos.filter(m => ymd(m.fecha) === hoy);
  const recientes = [...DB.movimientos].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 8);
  $('#view').innerHTML = `
    <div class="kpis">
      <div class="kpi"><div class="lbl">Productos registrados</div><div class="val" id="kProd">${activos.length}</div></div>
      <div class="kpi"><div class="lbl">Unidades disponibles</div><div class="val" id="kUni">${activos.reduce((a, p) => a + p.stock_actual, 0).toLocaleString('es-DO')}</div></div>
      <div class="kpi warn"><div class="lbl">Productos con stock bajo</div><div class="val" id="kBajo">${activos.filter(bajo).length}</div></div>
      <div class="kpi mov"><div class="lbl">Movimientos de hoy</div><div class="val" id="kHoy">${movHoy.length}</div></div>
    </div>
    <div class="card"><h3>Accesos rápidos</h3><div class="quick">
      <button data-go="entradas">↓ Registrar entrada</button><button data-go="salidas">↑ Registrar salida</button>
      <button data-go="existencias">☰ Consultar existencias</button><button data-go="alertas">⚠ Ver alertas</button>
      ${esAdmin() ? '<button data-go="productos">＋ Nuevo producto</button><button data-go="reportes">▤ Reportes</button>' : ''}
    </div></div>
    <div class="card"><h3>Movimientos recientes</h3>${tablaMovimientos(recientes)}</div>`;
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { location.hash = b.dataset.go; });
};

function tablaMovimientos(lista, conDetalle = false) {
  if (!lista.length) return '<p class="empty">No hay movimientos para mostrar.</p>';
  return `<div class="table-wrap"><table><thead><tr><th>N.º</th><th>Fecha</th><th>Tipo</th><th>Motivo</th><th>Proveedor</th><th class="num">Productos</th><th class="num">Unidades</th><th class="num">Valor</th><th>Usuario</th><th>Estado</th></tr></thead><tbody>
  ${lista.map(m => `<tr><td>#${m.id_movimiento}</td><td>${fmtFecha(m.fecha)}</td><td><span class="tag ${m.tipo === 'Entrada' ? 'in' : 'out'}">${m.tipo}</span></td><td>${esc(m.motivo)}</td><td>${esc(m.id_proveedor ? prov(m.id_proveedor)?.nombre : '—')}</td><td class="num">${detalles(m.id_movimiento).length}</td><td class="num">${unidadesMov(m)}</td><td class="num">${money(totalMov(m))}</td><td>${esc(usr(m.id_usuario)?.nombre)}</td><td><span class="tag ok">${m.estado}</span></td></tr>
  ${conDetalle ? `<tr class="detail-row"><td></td><td colspan="9">${detalles(m.id_movimiento).map(d => `${esc(prod(d.id_producto)?.codigo)} ${esc(prod(d.id_producto)?.nombre)} × ${d.cantidad} @ ${money(d.costo_unitario)}`).join(' · ')}</td></tr>` : ''}`).join('')}
  </tbody></table></div>`;
}

/* --- Productos --- */
VISTAS.productos = () => {
  $('#view').innerHTML = `
    <div class="note">El <strong>stock actual</strong> no se edita aquí: solo cambia mediante entradas y salidas registradas.</div>
    <div class="card"><div class="toolbar">
      <input class="grow" id="pBus" placeholder="Buscar por código o nombre…">
      <select id="pCat"><option value="">Todas las categorías</option>${DB.categorias.map(c => `<option value="${c.id_categoria}">${esc(c.nombre)}</option>`).join('')}</select>
      ${esAdmin() ? '<button class="btn primary" id="pNuevo">＋ Nuevo producto</button>' : ''}
    </div><div id="pTabla"></div></div>`;
  const pintar = () => {
    const q = $('#pBus').value.trim().toLowerCase(), c = Number($('#pCat').value);
    const lista = DB.productos.filter(p => (!q || p.codigo.toLowerCase().includes(q) || p.nombre.toLowerCase().includes(q)) && (!c || p.id_categoria === c));
    $('#pTabla').innerHTML = !lista.length ? '<p class="empty">No se encontraron productos.</p>' : `<div class="table-wrap"><table><thead><tr><th>Código</th><th>Nombre</th><th>Categoría</th><th>Proveedor principal</th><th class="num">P. compra</th><th class="num">P. venta</th><th class="num">Stock</th><th class="num">Mínimo</th><th>Estado</th>${esAdmin() ? '<th></th>' : ''}</tr></thead><tbody>
    ${lista.map(p => `<tr><td><strong>${esc(p.codigo)}</strong></td><td>${esc(p.nombre)}</td><td>${esc(cat(p.id_categoria)?.nombre)}</td><td>${esc(p.id_proveedor ? prov(p.id_proveedor)?.nombre : '—')}</td><td class="num">${money(p.precio_compra)}</td><td class="num">${money(p.precio_venta)}</td><td class="num">${p.stock_actual}</td><td class="num">${p.stock_minimo}</td><td>${!p.activo ? '<span class="tag off">Inactivo</span>' : bajo(p) ? '<span class="tag warn">Stock bajo</span>' : '<span class="tag ok">Normal</span>'}</td>${esAdmin() ? `<td><button class="btn sm" data-edit="${p.id_producto}">Editar</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
    document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => formProducto(prod(Number(b.dataset.edit))));
  };
  $('#pBus').oninput = pintar; $('#pCat').onchange = pintar; pintar();
  if (esAdmin()) $('#pNuevo').onclick = () => formProducto(null);
};

function formProducto(p) {
  const cats = DB.categorias.filter(c => c.activo || (p && c.id_categoria === p.id_categoria));
  modal(p ? `Editar producto ${p.codigo}` : 'Registrar producto', `
    <form class="form-grid" id="fProd" novalidate>
      <label>Código *<input id="fCod" maxlength="20" value="${esc(p?.codigo)}"></label>
      <label>Nombre *<input id="fNom" maxlength="80" value="${esc(p?.nombre)}"></label>
      <label>Categoría *<select id="fCat"><option value="">Seleccione…</option>${cats.map(c => `<option value="${c.id_categoria}" ${p?.id_categoria === c.id_categoria ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
      <label>Proveedor principal (opcional)<select id="fProv"><option value="">— Ninguno —</option>${DB.proveedores.filter(x => x.activo || x.id_proveedor === p?.id_proveedor).map(x => `<option value="${x.id_proveedor}" ${p?.id_proveedor === x.id_proveedor ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
      <label>Precio de compra (RD$) *<input id="fPc" type="number" min="0" step="0.01" value="${p?.precio_compra ?? ''}"></label>
      <label>Precio de venta (RD$) *<input id="fPv" type="number" min="0" step="0.01" value="${p?.precio_venta ?? ''}"></label>
      <label>Stock mínimo *<input id="fMin" type="number" min="0" step="1" value="${p?.stock_minimo ?? ''}"></label>
      <label>Stock actual<input value="${p ? p.stock_actual : 0}" disabled title="Se actualiza solo con entradas y salidas"></label>
      <label class="span2">Descripción<input id="fDes" maxlength="150" value="${esc(p?.descripcion)}"></label>
      ${p ? `<label class="span2" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="fAct" style="width:auto" ${p.activo ? 'checked' : ''}> Producto activo</label>` : ''}
    </form><p class="err" id="fErr"></p>`,
    [{ text: 'Cancelar', cls: 'ghost' }, { text: p ? 'Guardar cambios' : 'Registrar', cls: 'primary', onClick: () => guardarProducto(p) }]);
}
function guardarProducto(p) {
  const v = { codigo: $('#fCod').value.trim().toUpperCase(), nombre: $('#fNom').value.trim(), id_categoria: Number($('#fCat').value), id_proveedor: Number($('#fProv').value) || null,
    pc: $('#fPc').value, pv: $('#fPv').value, min: $('#fMin').value, descripcion: $('#fDes').value.trim() };
  const err = m => { $('#fErr').textContent = m; return false; };
  if (!v.codigo || !v.nombre) return err('El código y el nombre son obligatorios.');
  if (!/^[A-Z0-9-]{2,20}$/.test(v.codigo)) return err('El código solo admite letras, números y guiones (2 a 20 caracteres).');
  if (DB.productos.some(x => x.codigo.toUpperCase() === v.codigo && x.id_producto !== p?.id_producto)) return err(`Ya existe un producto con el código ${v.codigo}.`);
  if (!v.id_categoria) return err('Seleccione una categoría.');
  const pc = Number(v.pc), pv = Number(v.pv), min = Number(v.min);
  if (v.pc === '' || v.pv === '' || v.min === '') return err('Complete los precios y el stock mínimo.');
  if (!(pc >= 0) || !(pv >= 0)) return err('Los precios no pueden ser negativos.');
  if (!Number.isInteger(min) || min < 0) return err('El stock mínimo debe ser un número entero no negativo.');
  if (pv < pc) return err('El precio de venta no puede ser menor que el precio de compra.');
  transaccion(db => {
    const datos = { codigo: v.codigo, nombre: v.nombre, descripcion: v.descripcion, id_categoria: v.id_categoria, id_proveedor: v.id_proveedor, precio_compra: pc, precio_venta: pv, stock_minimo: min };
    if (p) Object.assign(db.productos.find(x => x.id_producto === p.id_producto), datos, { activo: $('#fAct').checked });
    else db.productos.push({ id_producto: nextId(db, 'productos'), ...datos, stock_actual: 0, activo: true });
  });
  toast(p ? 'Producto actualizado correctamente.' : 'Producto registrado correctamente.');
  setTimeout(refrescar);
}

/* --- Catálogos simples: categorías y proveedores --- */
function vistaCatalogo(cfg) {
  $('#view').innerHTML = `<div class="card"><div class="toolbar"><input class="grow" id="cBus" placeholder="Buscar…"><button class="btn primary" id="cNuevo">＋ ${cfg.nuevo}</button></div><div id="cTabla"></div></div>`;
  const pintar = () => {
    const q = $('#cBus').value.trim().toLowerCase();
    const lista = DB[cfg.tabla].filter(x => !q || cfg.campos.some(f => String(x[f.k] ?? '').toLowerCase().includes(q)));
    $('#cTabla').innerHTML = !lista.length ? '<p class="empty">Sin resultados.</p>' : `<div class="table-wrap"><table><thead><tr>${cfg.campos.filter(f => !f.oculto).map(f => `<th>${f.t}</th>`).join('')}${cfg.extra ? `<th class="num">${cfg.extra.t}</th>` : ''}<th>Estado</th><th></th></tr></thead><tbody>
    ${lista.map(x => `<tr>${cfg.campos.filter(f => !f.oculto).map(f => `<td>${esc(x[f.k]) || '—'}</td>`).join('')}${cfg.extra ? `<td class="num">${cfg.extra.v(x)}</td>` : ''}<td>${x.activo ? '<span class="tag ok">Activo</span>' : '<span class="tag off">Inactivo</span>'}</td>
    <td><button class="btn sm" data-ed="${x[cfg.id]}">Editar</button> <button class="btn sm ${x.activo ? 'ghost' : 'in'}" data-tg="${x[cfg.id]}">${x.activo ? 'Desactivar' : 'Activar'}</button></td></tr>`).join('')}</tbody></table></div>`;
    document.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => form(DB[cfg.tabla].find(x => x[cfg.id] === Number(b.dataset.ed))));
    document.querySelectorAll('[data-tg]').forEach(b => b.onclick = () => {
      const x = DB[cfg.tabla].find(y => y[cfg.id] === Number(b.dataset.tg));
      confirmar(`${x.activo ? 'Desactivar' : 'Activar'} ${cfg.sing}`, `<p>¿Confirma ${x.activo ? 'desactivar' : 'activar'} <strong>${esc(x.nombre)}</strong>?${x.activo ? ' Dejará de aparecer en los formularios nuevos, pero se conserva su historial.' : ''}</p>`, 'Confirmar', 'primary', () => {
        transaccion(db => { const y = db[cfg.tabla].find(z => z[cfg.id] === x[cfg.id]); y.activo = !y.activo; });
        toast(`${cfg.Sing} ${x.activo ? 'desactivado/a' : 'activado/a'}.`); setTimeout(refrescar);
      });
    });
  };
  const form = x => modal(x ? `Editar ${cfg.sing}` : `Registrar ${cfg.sing}`, `<form class="form-grid" novalidate>${cfg.campos.map(f => `<label class="${f.ancho ? 'span2' : ''}">${f.t}${f.req ? ' *' : ''}<input id="c_${f.k}" maxlength="${f.max || 80}" value="${esc(x?.[f.k])}"></label>`).join('')}</form><p class="err" id="cErr"></p>`,
    [{ text: 'Cancelar', cls: 'ghost' }, { text: x ? 'Guardar cambios' : 'Registrar', cls: 'primary', onClick: () => {
      const v = {}; cfg.campos.forEach(f => v[f.k] = $('#c_' + f.k).value.trim());
      const e = cfg.validar(v, x); if (e) { $('#cErr').textContent = e; return false; }
      transaccion(db => { if (x) Object.assign(db[cfg.tabla].find(z => z[cfg.id] === x[cfg.id]), v); else db[cfg.tabla].push({ [cfg.id]: nextId(db, cfg.tabla), ...v, activo: true }); });
      toast(x ? `${cfg.Sing} actualizado/a.` : `${cfg.Sing} registrado/a.`); setTimeout(refrescar);
    } }]);
  $('#cBus').oninput = pintar; $('#cNuevo').onclick = () => form(null); pintar();
}
const nombreDuplicado = (tabla, id, v, x) => DB[tabla].some(z => z.nombre.toLowerCase() === v.nombre.toLowerCase() && z[id] !== x?.[id]);
VISTAS.categorias = () => vistaCatalogo({ tabla: 'categorias', id: 'id_categoria', sing: 'categoría', Sing: 'Categoría', nuevo: 'Nueva categoría',
  campos: [{ k: 'nombre', t: 'Nombre', req: true, max: 50 }, { k: 'descripcion', t: 'Descripción', max: 150 }],
  extra: { t: 'Productos', v: c => DB.productos.filter(p => p.id_categoria === c.id_categoria).length },
  validar: (v, x) => !v.nombre ? 'El nombre es obligatorio.' : nombreDuplicado('categorias', 'id_categoria', v, x) ? 'Ya existe una categoría con ese nombre.' : '' });
VISTAS.proveedores = () => vistaCatalogo({ tabla: 'proveedores', id: 'id_proveedor', sing: 'proveedor', Sing: 'Proveedor', nuevo: 'Nuevo proveedor',
  campos: [{ k: 'nombre', t: 'Nombre / razón social', req: true }, { k: 'rnc', t: 'RNC', max: 15 }, { k: 'telefono', t: 'Teléfono', req: true, max: 15 }, { k: 'correo', t: 'Correo' }, { k: 'direccion', t: 'Dirección', ancho: true, max: 150 }],
  validar: (v, x) => !v.nombre || !v.telefono ? 'El nombre y el teléfono son obligatorios.'
    : !/^[0-9+()\s-]{7,15}$/.test(v.telefono) ? 'El teléfono no es válido.'
    : v.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.correo) ? 'El correo no es válido.'
    : v.rnc && !/^[0-9-]{9,13}$/.test(v.rnc) ? 'El RNC solo admite números y guiones.'
    : nombreDuplicado('proveedores', 'id_proveedor', v, x) ? 'Ya existe un proveedor con ese nombre.' : '' });

/* --- Entradas y salidas --- */
let lineas = [];
function vistaMovimiento(tipo) {
  const esEnt = tipo === 'Entrada';
  lineas = [{ id: '', cant: '', costo: '' }];
  $('#view').innerHTML = `<div class="card">
    <div class="form-grid" style="margin-bottom:14px">
      ${esEnt ? `<label>Proveedor (cuando corresponda)<select id="mProv"><option value="">— Sin proveedor —</option>${DB.proveedores.filter(p => p.activo).map(p => `<option value="${p.id_proveedor}">${esc(p.nombre)}</option>`).join('')}</select></label>
      <label>Motivo<select id="mMot"><option>Compra a proveedor</option><option>Devolución de cliente</option><option>Ajuste de inventario</option></select></label>`
      : `<label>Motivo de la salida *<select id="mMot"><option value="">Seleccione…</option><option>Venta</option><option>Producto dañado</option><option>Producto vencido</option><option>Pérdida</option></select></label>`}
      <label class="${esEnt ? 'span2' : ''}">Observación<input id="mObs" maxlength="150" placeholder="Opcional (ej. n.º de factura)"></label>
    </div>
    <div class="table-wrap"><table class="lines"><thead><tr><th>Producto</th>${esEnt ? '' : '<th class="num">Disponible</th>'}<th>Cantidad</th><th>${esEnt ? 'Costo unitario (RD$)' : 'Costo unitario'}</th><th class="num">Subtotal</th><th></th></tr></thead><tbody id="mLineas"></tbody></table></div>
    <div class="total-row"><button class="btn ghost" id="mAdd">＋ Agregar producto</button><div><strong>Total: <span id="mTotal">RD$ 0.00</span></strong></div></div>
    <p class="err" id="mErr"></p>
    <div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn ghost" id="mLimpiar">Limpiar</button><button class="btn ${esEnt ? 'in' : 'out'}" id="mOk">Confirmar ${tipo.toLowerCase()}</button></div>
  </div>
  <div class="card"><h3>Últimas ${esEnt ? 'entradas' : 'salidas'}</h3>${tablaMovimientos([...DB.movimientos].filter(m => m.tipo === tipo).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 5), true)}</div>`;
  const opciones = DB.productos.filter(p => p.activo);
  const pintar = () => {
    $('#mLineas').innerHTML = lineas.map((l, i) => { const p = prod(Number(l.id)); const insuf = !esEnt && p && Number(l.cant) > p.stock_actual; return `<tr>
      <td><select data-i="${i}" data-f="id" style="min-width:220px"><option value="">Seleccione…</option>${opciones.map(o => `<option value="${o.id_producto}" ${String(o.id_producto) === String(l.id) ? 'selected' : ''}>${esc(o.codigo)} · ${esc(o.nombre)}</option>`).join('')}</select></td>
      ${esEnt ? '' : `<td class="num">${p ? `<span class="tag ${p.stock_actual === 0 ? 'danger' : bajo(p) ? 'warn' : 'ok'}">${p.stock_actual}</span>` : '—'}</td>`}
      <td><input type="number" min="1" step="1" data-i="${i}" data-f="cant" value="${l.cant}" style="${insuf ? 'border-color:var(--danger)' : ''}"></td>
      <td>${esEnt ? `<input type="number" min="0" step="0.01" data-i="${i}" data-f="costo" value="${l.costo}">` : (p ? money(p.precio_compra) : '—')}</td>
      <td class="num" data-sub="${i}"></td>
      <td><button class="btn sm ghost" data-del="${i}" title="Quitar línea">✕</button></td></tr>`; }).join('');
    totales();
    document.querySelectorAll('#mLineas [data-f]').forEach(el => el.oninput = el.onchange = () => {
      const l = lineas[el.dataset.i]; l[el.dataset.f] = el.value;
      if (el.dataset.f === 'id') { const p = prod(Number(el.value)); if (esEnt && p && l.costo === '') l.costo = p.precio_compra; pintar(); } else totales();
    });
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { lineas.splice(Number(b.dataset.del), 1); if (!lineas.length) lineas.push({ id: '', cant: '', costo: '' }); pintar(); });
  };
  const costoDe = l => esEnt ? Number(l.costo) : (prod(Number(l.id))?.precio_compra || 0);
  const totales = () => {
    let t = 0; lineas.forEach((l, i) => { const s = (Number(l.cant) || 0) * (costoDe(l) || 0); t += s; const c = document.querySelector(`[data-sub="${i}"]`); if (c) c.textContent = money(s); });
    $('#mTotal').textContent = money(t);
  };
  $('#mAdd').onclick = () => { lineas.push({ id: '', cant: '', costo: '' }); pintar(); };
  $('#mLimpiar').onclick = () => vistaMovimiento(tipo);
  $('#mOk').onclick = () => {
    $('#mErr').textContent = '';
    const motivo = $('#mMot').value;
    if (!motivo) { $('#mErr').textContent = 'Seleccione el motivo de la salida.'; return; }
    const usadas = lineas.filter(l => l.id || l.cant || l.costo);
    const datos = usadas.map(l => [Number(l.id), Number(l.cant), costoDe(l)]);
    for (const l of usadas) {
      if (l.cant === '' || (esEnt && l.costo === '')) { $('#mErr').textContent = 'Complete la cantidad' + (esEnt ? ' y el costo' : '') + ' de cada producto.'; return; }
    }
    // Validación previa (sobre una copia) para mostrar el error antes de pedir confirmación.
    try { aplicarMovimiento(JSON.parse(JSON.stringify(DB)), { tipo, fecha: '', id_usuario: 0, id_proveedor: null, motivo, observacion: '' }, datos); }
    catch (e) { $('#mErr').textContent = e.message; toast(e.message, 'error'); return; }
    const resumen = datos.map(([id, c, k]) => `<li>${esc(prod(id).codigo)} ${esc(prod(id).nombre)}: <strong>${esEnt ? '+' : '−'}${c}</strong> (stock ${prod(id).stock_actual} → ${prod(id).stock_actual + (esEnt ? c : -c)})</li>`).join('');
    confirmar(`Confirmar ${tipo.toLowerCase()}`, `<p>Motivo: <strong>${esc(motivo)}</strong></p><ul>${resumen}</ul><p style="color:var(--muted);font-size:12.5px">Una vez confirmado, el movimiento no se puede eliminar.</p>`, 'Confirmar', esEnt ? 'in' : 'out', () => {
      try {
        const id = transaccion(db => aplicarMovimiento(db, { tipo, fecha: new Date().toISOString(), id_usuario: usuario.id_usuario, id_proveedor: esEnt ? (Number($('#mProv').value) || null) : null, motivo, observacion: $('#mObs').value.trim() }, datos));
        toast(`${tipo} #${id} registrada. Existencias actualizadas.`);
        const nuevasAlertas = datos.map(d => prod(d[0])).filter(bajo);
        if (!esEnt && nuevasAlertas.length) setTimeout(() => toast(`Alerta: ${nuevasAlertas.map(p => p.nombre).join(', ')} en stock bajo.`, 'error'), 300);
        setTimeout(() => vistaMovimiento(tipo)); pintarMenu(tipo === 'Entrada' ? 'entradas' : 'salidas');
      } catch (e) { toast('No se aplicó ningún cambio: ' + e.message, 'error'); }
    });
  };
  pintar();
}
VISTAS.entradas = () => vistaMovimiento('Entrada');
VISTAS.salidas = () => vistaMovimiento('Salida');

/* --- Existencias --- */
VISTAS.existencias = () => {
  $('#view').innerHTML = `<div class="card"><div class="toolbar">
    <input class="grow" id="eBus" placeholder="Buscar por código o nombre…">
    <select id="eCat"><option value="">Todas las categorías</option>${DB.categorias.map(c => `<option value="${c.id_categoria}">${esc(c.nombre)}</option>`).join('')}</select>
    <select id="eEst"><option value="">Todos los estados</option><option value="bajo">Solo stock bajo</option><option value="normal">Solo stock normal</option></select>
  </div><div id="eTabla"></div></div>`;
  const pintar = () => {
    const q = $('#eBus').value.trim().toLowerCase(), c = Number($('#eCat').value), est = $('#eEst').value;
    const lista = DB.productos.filter(p => p.activo && (!q || p.codigo.toLowerCase().includes(q) || p.nombre.toLowerCase().includes(q)) && (!c || p.id_categoria === c) && (!est || (est === 'bajo') === bajo(p)));
    $('#eTabla').innerHTML = !lista.length ? '<p class="empty">No se encontraron productos.</p>' : `<div class="table-wrap"><table><thead><tr><th>Código</th><th>Nombre</th><th>Categoría</th><th class="num">Stock actual</th><th class="num">Stock mínimo</th><th>Estado</th></tr></thead><tbody>
    ${lista.map(p => `<tr><td><strong>${esc(p.codigo)}</strong></td><td>${esc(p.nombre)}</td><td>${esc(cat(p.id_categoria)?.nombre)}</td><td class="num"><strong>${p.stock_actual}</strong></td><td class="num">${p.stock_minimo}</td><td>${p.stock_actual === 0 ? '<span class="tag danger">Agotado</span>' : bajo(p) ? '<span class="tag warn">Stock bajo</span>' : '<span class="tag ok">Normal</span>'}</td></tr>`).join('')}</tbody></table></div>
    <p style="color:var(--muted);font-size:12.5px;margin:10px 0 0">${lista.length} producto(s) · ${lista.reduce((a, p) => a + p.stock_actual, 0)} unidades</p>`;
  };
  ['#eBus', '#eCat', '#eEst'].forEach(s => $(s).oninput = $(s).onchange = pintar); pintar();
};

/* --- Alertas --- */
VISTAS.alertas = () => {
  const lista = DB.productos.filter(bajo).sort((a, b) => a.stock_actual / Math.max(a.stock_minimo, 1) - b.stock_actual / Math.max(b.stock_minimo, 1));
  $('#view').innerHTML = `<div class="card"><h3>Productos que necesitan reposición (stock actual ≤ stock mínimo)</h3>
    ${!lista.length ? '<p class="empty">✓ No hay productos con stock bajo.</p>' : lista.map(p => `<div class="alert-item ${p.stock_actual === 0 ? 'zero' : ''}">
      <div class="grow"><strong>${esc(p.codigo)} · ${esc(p.nombre)}</strong><div style="color:var(--muted);font-size:12.5px">${esc(cat(p.id_categoria)?.nombre)} · Proveedor: ${esc(p.id_proveedor ? prov(p.id_proveedor)?.nombre : 'sin asignar')}</div>
      <div class="bar"><span style="width:${Math.min(100, p.stock_actual / Math.max(p.stock_minimo, 1) * 100)}%"></span></div></div>
      <div style="text-align:right"><span class="tag ${p.stock_actual === 0 ? 'danger' : 'warn'}">${p.stock_actual === 0 ? 'Agotado' : 'Stock bajo'}</span><div style="font-size:12.5px;margin-top:4px">${p.stock_actual} / mín. ${p.stock_minimo}</div><div style="font-size:12px;color:var(--muted)">Sugerido reponer: ${p.stock_minimo * 2 - p.stock_actual}</div></div>
    </div>`).join('')}
    ${lista.length ? '<button class="btn in" id="aEnt" style="margin-top:8px">↓ Registrar entrada de reposición</button>' : ''}</div>`;
  if (lista.length) $('#aEnt').onclick = () => { location.hash = 'entradas'; };
};

/* --- Reportes --- */
let repTab = 'existencias';
VISTAS.reportes = () => {
  const hoy = new Date(), hace30 = new Date(); hace30.setDate(hoy.getDate() - 30);
  $('#view').innerHTML = `<div class="tabs">${[['existencias', 'Existencias actuales'], ['entradas', 'Entradas'], ['salidas', 'Salidas'], ['historial', 'Historial de movimientos']].map(([k, t]) => `<button data-tab="${k}" class="${repTab === k ? 'active' : ''}">${t}</button>`).join('')}</div>
  <div class="card"><div class="toolbar" id="rFiltros">
    <label>Desde<input type="date" id="rDesde" value="${ymd(hace30)}"></label><label>Hasta<input type="date" id="rHasta" value="${ymd(hoy)}"></label>
    <span class="grow"></span><button class="btn ghost" id="rCsv">⇩ Exportar a Excel (CSV)</button><button class="btn ghost" id="rPdf">⎙ Imprimir / PDF</button>
  </div><div id="rCont"></div></div>`;
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { repTab = b.dataset.tab; VISTAS.reportes(); });
  let filas = [];
  const pintar = () => {
    const d = $('#rDesde').value, h = $('#rHasta').value;
    $('#rFiltros').querySelectorAll('label').forEach(l => l.style.display = repTab === 'existencias' ? 'none' : '');
    if (repTab !== 'existencias' && d && h && d > h) { $('#rCont').innerHTML = '<p class="err">La fecha inicial no puede ser posterior a la final.</p>'; filas = []; return; }
    if (repTab === 'existencias') {
      const ps = DB.productos.filter(p => p.activo);
      filas = [['Código', 'Producto', 'Categoría', 'Stock actual', 'Stock mínimo', 'Costo unitario', 'Valor en inventario', 'Estado'], ...ps.map(p => [p.codigo, p.nombre, cat(p.id_categoria)?.nombre, p.stock_actual, p.stock_minimo, p.precio_compra.toFixed(2), (p.stock_actual * p.precio_compra).toFixed(2), bajo(p) ? 'Stock bajo' : 'Normal'])];
      const valor = ps.reduce((a, p) => a + p.stock_actual * p.precio_compra, 0);
      $('#rCont').innerHTML = `<h3>Reporte de existencias al ${fmtFecha(new Date().toISOString())}</h3>${tablaSimple(filas, [3, 4, 5, 6])}<p><strong>Valor total del inventario (a costo): ${money(valor)}</strong></p>`;
    } else {
      const movs = DB.movimientos.filter(m => (repTab === 'historial' || m.tipo === (repTab === 'entradas' ? 'Entrada' : 'Salida')) && (!d || ymd(m.fecha) >= d) && (!h || ymd(m.fecha) <= h)).sort((a, b) => b.fecha.localeCompare(a.fecha));
      filas = [['N.º', 'Fecha', 'Tipo', 'Motivo', 'Proveedor', 'Código', 'Producto', 'Cantidad', 'Costo unitario', 'Subtotal', 'Usuario']];
      movs.forEach(m => detalles(m.id_movimiento).forEach(x => filas.push([m.id_movimiento, fmtFecha(m.fecha), m.tipo, m.motivo, m.id_proveedor ? prov(m.id_proveedor)?.nombre : '', prod(x.id_producto)?.codigo, prod(x.id_producto)?.nombre, x.cantidad, x.costo_unitario.toFixed(2), (x.cantidad * x.costo_unitario).toFixed(2), usr(m.id_usuario)?.nombre])));
      const uni = movs.reduce((a, m) => a + unidadesMov(m), 0), val = movs.reduce((a, m) => a + totalMov(m), 0);
      const porMotivo = {}; movs.forEach(m => porMotivo[m.motivo] = (porMotivo[m.motivo] || 0) + unidadesMov(m));
      $('#rCont').innerHTML = `<h3>${{ entradas: 'Entradas registradas', salidas: 'Salidas registradas', historial: 'Historial de movimientos' }[repTab]} del ${d || '…'} al ${h || '…'}</h3>
        <div class="kpis" style="grid-template-columns:repeat(3,1fr)"><div class="kpi"><div class="lbl">Movimientos</div><div class="val">${movs.length}</div></div><div class="kpi"><div class="lbl">Unidades</div><div class="val">${uni}</div></div><div class="kpi"><div class="lbl">Valor (a costo)</div><div class="val" style="font-size:20px">${money(val)}</div></div></div>
        ${Object.keys(porMotivo).length ? `<p>${Object.entries(porMotivo).map(([k, v]) => `<span class="tag ok">${esc(k)}: ${v} u.</span>`).join(' ')}</p>` : ''}
        ${filas.length > 1 ? tablaSimple(filas, [7, 8, 9]) : '<p class="empty">No hay movimientos en el período seleccionado.</p>'}`;
    }
  };
  $('#rDesde').onchange = $('#rHasta').onchange = pintar;
  $('#rCsv').onclick = () => {
    if (filas.length < 2) { toast('No hay datos para exportar.', 'error'); return; }
    const csv = '﻿' + filas.map(f => f.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `reporte_${repTab}_${ymd(new Date())}.csv`; a.click(); URL.revokeObjectURL(a.href); toast('Reporte exportado (se abre con Excel).');
  };
  $('#rPdf').onclick = () => window.print();
  pintar();
};
function tablaSimple(filas, numCols) {
  return `<div class="table-wrap"><table><thead><tr>${filas[0].map((h, i) => `<th class="${numCols.includes(i) ? 'num' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${filas.slice(1).map(f => `<tr>${f.map((c, i) => `<td class="${numCols.includes(i) ? 'num' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/* --- Usuarios --- */
VISTAS.usuarios = () => {
  $('#view').innerHTML = `<div class="card"><div class="toolbar"><span class="grow"></span><button class="btn primary" id="uNuevo">＋ Nuevo usuario</button></div>
  <div class="table-wrap"><table><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th></th></tr></thead><tbody>
  ${DB.usuarios.map(u => `<tr><td>${esc(u.nombre)}</td><td>${esc(u.correo)}</td><td><span class="tag ok">${u.rol}</span></td><td>${u.activo ? '<span class="tag ok">Activo</span>' : '<span class="tag off">Inactivo</span>'}</td>
  <td><button class="btn sm" data-ue="${u.id_usuario}">Editar</button> ${u.id_usuario !== usuario.id_usuario ? `<button class="btn sm ghost" data-ut="${u.id_usuario}">${u.activo ? 'Desactivar' : 'Activar'}</button>` : ''}</td></tr>`).join('')}
  </tbody></table></div></div>`;
  const form = u => modal(u ? 'Editar usuario' : 'Registrar usuario', `<form class="form-grid" novalidate>
    <label>Nombre *<input id="uN" maxlength="80" value="${esc(u?.nombre)}"></label>
    <label>Correo *<input id="uC" type="email" maxlength="80" value="${esc(u?.correo)}"></label>
    <label>Rol *<select id="uR" ${u?.id_usuario === usuario.id_usuario ? 'disabled' : ''}><option ${u?.rol === 'Empleado' ? 'selected' : ''}>Empleado</option><option ${u?.rol === 'Administrador' ? 'selected' : ''}>Administrador</option></select></label>
    <label>Contraseña ${u ? '(dejar vacía para no cambiarla)' : '*'}<input id="uP" type="password" maxlength="40"></label>
  </form><p class="err" id="uErr"></p>`, [{ text: 'Cancelar', cls: 'ghost' }, { text: u ? 'Guardar cambios' : 'Registrar', cls: 'primary', onClick: () => {
    const v = { nombre: $('#uN').value.trim(), correo: $('#uC').value.trim().toLowerCase(), rol: $('#uR').value, pass: $('#uP').value };
    const err = m => { $('#uErr').textContent = m; return false; };
    if (!v.nombre || !v.correo) return err('El nombre y el correo son obligatorios.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.correo)) return err('El correo no es válido.');
    if (DB.usuarios.some(x => x.correo === v.correo && x.id_usuario !== u?.id_usuario)) return err('Ya existe un usuario con ese correo.');
    if ((!u || v.pass) && (v.pass.length < 8 || !/\d/.test(v.pass) || !/[A-Za-z]/.test(v.pass))) return err('La contraseña debe tener al menos 8 caracteres, con letras y números.');
    transaccion(db => {
      const d = { nombre: v.nombre, correo: v.correo, rol: v.rol }; if (v.pass) d.contrasena = v.pass;
      if (u) Object.assign(db.usuarios.find(x => x.id_usuario === u.id_usuario), d); else db.usuarios.push({ id_usuario: nextId(db, 'usuarios'), ...d, activo: true });
    });
    usuario = usr(usuario.id_usuario); $('#uName').textContent = usuario.nombre;
    toast(u ? 'Usuario actualizado.' : 'Usuario registrado.'); setTimeout(refrescar);
  } }]);
  $('#uNuevo').onclick = () => form(null);
  document.querySelectorAll('[data-ue]').forEach(b => b.onclick = () => form(usr(Number(b.dataset.ue))));
  document.querySelectorAll('[data-ut]').forEach(b => b.onclick = () => { const u = usr(Number(b.dataset.ut));
    confirmar(`${u.activo ? 'Desactivar' : 'Activar'} usuario`, `<p>¿Confirma ${u.activo ? 'desactivar' : 'activar'} a <strong>${esc(u.nombre)}</strong>?</p>`, 'Confirmar', 'primary', () => {
      transaccion(db => { const x = db.usuarios.find(y => y.id_usuario === u.id_usuario); x.activo = !x.activo; }); toast('Estado del usuario actualizado.'); setTimeout(refrescar); }); });
};

/* Utilidad para la demostración: restaurar los datos iniciales (desde la consola: restaurarDemo()). */
window.restaurarDemo = () => { localStorage.removeItem(STORE_KEY); DB = load(); usuario && router(); return 'Datos de demostración restaurados.'; };

DB = load();
iniciar();
