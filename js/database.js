// Conexión SQLite (sql.js) y persistencia en IndexedDB
const BaseDatos = (() => {
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/';
  const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS clientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre VARCHAR(255) NOT NULL CHECK (length(nombre) <= 255),
    correo_electronico VARCHAR(255) COLLATE NOCASE UNIQUE NOT NULL CHECK (length(correo_electronico) <= 255),
    telefono VARCHAR(20) CHECK (length(telefono) <= 20)
  );
  CREATE TABLE IF NOT EXISTS proveedores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre VARCHAR(255) NOT NULL CHECK (length(nombre) <= 255),
    telefono VARCHAR(20) CHECK (length(telefono) <= 20)
  );
  CREATE TABLE IF NOT EXISTS productos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre VARCHAR(255) NOT NULL CHECK (length(nombre) <= 255),
    precio DECIMAL(10,2) NOT NULL CHECK (precio >= 0),
    unidades_disponibles INT NOT NULL CHECK (unidades_disponibles >= 0),
    proveedor_id INTEGER NOT NULL,
    FOREIGN KEY (proveedor_id) REFERENCES proveedores(id) ON DELETE RESTRICT
  );
  CREATE TABLE IF NOT EXISTS ventas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha_venta DATETIME NOT NULL,
    cliente_id INTEGER NOT NULL,
    producto_id INTEGER NOT NULL,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_unitario DECIMAL(10,2) NOT NULL CHECK (precio_unitario >= 0),
    FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE RESTRICT,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT
  );`;
  let db, idb, SQL;

  const pedir = (req) => new Promise((ok, mal) => {
    req.onsuccess = () => ok(req.result);
    req.onerror = () => mal(req.error);
  });
  const almacen = (modo) => idb.transaction('datos', modo).objectStore('datos');

  function abrir(bytes) {
    db = new SQL.Database(bytes);
    db.run('PRAGMA foreign_keys = ON');
  }

  async function iniciar() {
    if (!window.initSqlJs) throw new Error('No se pudo cargar sql.js. Comprueba tu conexión a Internet.');
    SQL = await initSqlJs({ locateFile: (archivo) => CDN + archivo });
    const req = indexedDB.open('gestion_tienda', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('datos');
    idb = await pedir(req);
    abrir(await pedir(almacen('readonly').get('sqlite')));
    db.run(ESQUEMA);
    await guardar();
  }

  function guardar() {
    const bytes = db.export();
    // export() reabre la conexión: hay que reactivar las claves ajenas
    db.run('PRAGMA foreign_keys = ON');
    return new Promise((ok, mal) => {
      const tx = idb.transaction('datos', 'readwrite');
      tx.objectStore('datos').put(bytes, 'sqlite');
      tx.oncomplete = ok;
      tx.onerror = tx.onabort = () => mal(new Error('No se pudieron guardar los datos en el navegador.'));
    });
  }

  function consultar(sql, params = []) {
    const st = db.prepare(sql);
    try {
      st.bind(params);
      const filas = [];
      while (st.step()) filas.push(st.getAsObject());
      return filas;
    } finally {
      st.free();
    }
  }

  async function ejecutar(sql, params) {
    db.run(sql, params);
    await guardar();
  }

  return { iniciar, consultar, ejecutar };
})();
