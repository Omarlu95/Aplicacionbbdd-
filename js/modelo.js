// Modelo: definición de las tablas, validación y operaciones CRUD
const Modelo = (() => {
  const texto = (n, etiqueta, max, requerido = true) => ({ n, etiqueta, tipo: 'text', max, requerido });
  const numero = (n, etiqueta, min, paso) => ({ n, etiqueta, tipo: 'number', min, paso, requerido: true });
  const ajena = (n, etiqueta, tabla) => ({ n, etiqueta, tipo: 'select', tabla, requerido: true });

  const tablas = {
    clientes: {
      titulo: 'Clientes', uno: 'cliente', icono: '👥',
      campos: [texto('nombre', 'Nombre', 255), { ...texto('correo_electronico', 'Correo electrónico', 255), tipo: 'email' }, texto('telefono', 'Teléfono', 20, false)],
      sql: 'SELECT * FROM clientes'
    },
    proveedores: {
      titulo: 'Proveedores', uno: 'proveedor', icono: '🚚',
      campos: [texto('nombre', 'Nombre', 255), texto('telefono', 'Teléfono', 20, false)],
      sql: 'SELECT * FROM proveedores'
    },
    productos: {
      titulo: 'Productos', uno: 'producto', icono: '📦',
      campos: [texto('nombre', 'Nombre', 255), numero('precio', 'Precio (€)', 0, '0.01'), numero('unidades_disponibles', 'Unidades disponibles', 0, '1'), ajena('proveedor_id', 'Proveedor', 'proveedores')],
      sql: 'SELECT t.*, p.nombre AS proveedor_id_nombre FROM productos t JOIN proveedores p ON p.id = t.proveedor_id'
    },
    ventas: {
      titulo: 'Ventas', uno: 'venta', icono: '🧾',
      campos: [{ n: 'fecha_venta', etiqueta: 'Fecha de venta', tipo: 'datetime-local', requerido: true }, ajena('cliente_id', 'Cliente', 'clientes'), ajena('producto_id', 'Producto', 'productos'), numero('cantidad', 'Cantidad', 1, '1'), numero('precio_unitario', 'Precio unitario (€)', 0, '0.01')],
      sql: 'SELECT t.*, c.nombre AS cliente_id_nombre, p.nombre AS producto_id_nombre FROM ventas t JOIN clientes c ON c.id = t.cliente_id JOIN productos p ON p.id = t.producto_id'
    }
  };

  const normalizar = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function listar(tabla, buscar = '') {
    const filas = BaseDatos.consultar(`SELECT * FROM (${tablas[tabla].sql}) ORDER BY id DESC`);
    const q = normalizar(buscar.trim());
    return filas.filter((f) => !q || Object.values(f).some((v) => normalizar(v).includes(q)));
  }

  const obtener = (tabla, id) => BaseDatos.consultar(`SELECT * FROM ${tabla} WHERE id = ?`, [id])[0];

  function validar(tabla, datos) {
    return tablas[tabla].campos.map((c) => {
      const crudo = String(datos[c.n] ?? '').trim();
      const fallo = (m) => { throw new Error(`${c.etiqueta}: ${m}`); };
      if (!crudo) return c.requerido ? fallo('es obligatorio.') : null;
      if (c.max && crudo.length > c.max) fallo(`admite como máximo ${c.max} caracteres.`);
      if (c.tipo === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(crudo)) fallo('no es un correo válido.');
      if (c.tipo === 'datetime-local') return crudo.replace('T', ' ') + (crudo.length === 16 ? ':00' : '');
      if (c.tipo !== 'number' && c.tipo !== 'select') return crudo;
      const v = Number(crudo);
      if (!Number.isFinite(v)) fallo('debe ser un número.');
      if (c.min !== undefined && v < c.min) fallo(`debe ser como mínimo ${c.min}.`);
      if (c.paso === '1' && !Number.isInteger(v)) fallo('debe ser un número entero.');
      if (c.paso === '0.01' && (v > 99999999.99 || Math.abs(v * 100 - Math.round(v * 100)) > 1e-6)) fallo('máximo 8 enteros y 2 decimales.');
      return v;
    });
  }

  function traducir(e, borrando) {
    const m = e.message;
    if (m.includes('UNIQUE')) return new Error('Ya existe un cliente con ese correo electrónico.');
    if (m.includes('FOREIGN KEY')) return new Error(borrando ? 'No se puede eliminar: hay registros relacionados (productos o ventas).' : 'El registro relacionado no existe.');
    return e;
  }

  async function guardar(tabla, datos, id) {
    const valores = validar(tabla, datos);
    const cols = tablas[tabla].campos.map((c) => c.n);
    const sql = id
      ? `UPDATE ${tabla} SET ${cols.map((c) => c + ' = ?').join(', ')} WHERE id = ?`
      : `INSERT INTO ${tabla} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
    try {
      await BaseDatos.ejecutar(sql, id ? [...valores, id] : valores);
    } catch (e) { throw traducir(e); }
  }

  async function eliminar(tabla, id) {
    try {
      await BaseDatos.ejecutar(`DELETE FROM ${tabla} WHERE id = ?`, [id]);
    } catch (e) { throw traducir(e, true); }
  }

  function estadisticas() {
    const [totales] = BaseDatos.consultar(`SELECT
      (SELECT COUNT(*) FROM clientes) AS clientes,
      (SELECT COUNT(*) FROM proveedores) AS proveedores,
      (SELECT COUNT(*) FROM productos) AS productos,
      (SELECT COUNT(*) FROM ventas) AS ventas,
      (SELECT COALESCE(SUM(cantidad * precio_unitario), 0) FROM ventas) AS ingresos,
      (SELECT COALESCE(SUM(unidades_disponibles), 0) FROM productos) AS unidades`);
    const escasos = BaseDatos.consultar('SELECT nombre, unidades_disponibles FROM productos WHERE unidades_disponibles <= 5 ORDER BY unidades_disponibles');
    return { totales, escasos, recientes: listar('ventas').sort((a, b) => b.fecha_venta.localeCompare(a.fecha_venta)).slice(0, 5) };
  }

  return { tablas, listar, obtener, guardar, eliminar, estadisticas };
})();
