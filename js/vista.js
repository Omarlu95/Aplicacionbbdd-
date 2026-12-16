// Vista: genera el HTML; no accede a la base de datos
const Vista = (() => {
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const euros = (v) => Number(v).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });

  function menu(tablas, activa) {
    const opciones = [['inicio', '📊', 'Panel'], ...Object.entries(tablas).map(([k, t]) => [k, t.icono, t.titulo])];
    $('#menu').innerHTML = opciones.map(([k, i, t]) => `<button data-ir="${k}" class="${k === activa ? 'activo' : ''}">${i} ${t}</button>`).join('');
  }

  function celda(campo, fila) {
    if (campo.tipo === 'select') return esc(fila[campo.n + '_nombre']);
    if (campo.paso === '0.01') return euros(fila[campo.n]);
    return esc(fila[campo.n] ?? '—');
  }

  function tablaHTML(def, filas, conAcciones) {
    if (!filas.length) return '<div class="tabla vacio">No hay registros que mostrar.</div>';
    const venta = def.uno === 'venta';
    return `<div class="tabla"><table><thead><tr><th>ID</th>${def.campos.map((c) => `<th>${c.etiqueta}</th>`).join('')}${venta ? '<th>Total</th>' : ''}${conAcciones ? '<th>Acciones</th>' : ''}</tr></thead><tbody>${filas.map((f) =>
      `<tr><td>${f.id}</td>${def.campos.map((c) => `<td>${celda(c, f)}</td>`).join('')}${venta ? `<td>${euros(f.cantidad * f.precio_unitario)}</td>` : ''}${conAcciones ? `<td><button class="sec" data-editar="${f.id}">✏️ Editar</button><button class="peligro" data-borrar="${f.id}">🗑️ Eliminar</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
  }

  function panel({ totales: t, escasos, recientes }, defVentas) {
    const cifras = [['👥 Clientes', t.clientes], ['🚚 Proveedores', t.proveedores], ['📦 Productos', t.productos], ['🧾 Ventas', t.ventas], ['💶 Ingresos', euros(t.ingresos)], ['🏷️ Unidades disponibles', t.unidades]];
    $('#contenido').innerHTML = `<h2>Panel de estadísticas</h2>
      <div class="cifras">${cifras.map(([n, v]) => `<div class="cifra">${n}<strong>${v}</strong></div>`).join('')}</div>
      <h3>Últimas ventas</h3>${tablaHTML(defVentas, recientes)}
      <h3>Productos con pocas existencias (5 o menos)</h3>
      <div class="tabla vacio">${escasos.map((p) => `${esc(p.nombre)}: <b>${p.unidades_disponibles}</b>`).join('<br>') || 'Ningún producto con pocas existencias.'}</div>`;
  }

  function seccion(def) {
    $('#contenido').innerHTML = `<h2>${def.icono} ${def.titulo}</h2>
      <div class="barra"><input id="buscar" type="search" placeholder="Buscar en ${def.titulo.toLowerCase()}…" aria-label="Buscar"><button data-nuevo>➕ Añadir ${def.uno}</button></div>
      <div id="listado"></div>`;
  }

  const listado = (def, filas) => { $('#listado').innerHTML = tablaHTML(def, filas, true); };

  function campoHTML(c, valor, opciones) {
    const req = c.requerido ? 'required' : '';
    if (c.tipo === 'select') {
      return `<label>${c.etiqueta}<select name="${c.n}" ${req}><option value="">Selecciona…</option>${opciones[c.n].map((o) => `<option value="${o.id}" ${o.id === valor ? 'selected' : ''}>${esc(o.nombre)} (ID ${o.id})</option>`).join('')}</select></label>`;
    }
    const extra = c.tipo === 'number' ? `min="${c.min}" step="${c.paso}"` : c.max ? `maxlength="${c.max}"` : 'step="1"';
    return `<label>${c.etiqueta}${c.requerido ? '' : ' (opcional)'}<input name="${c.n}" type="${c.tipo}" value="${esc(valor)}" ${extra} ${req}></label>`;
  }

  function formulario(def, registro, opciones) {
    $('#dialogo').innerHTML = `<form novalidate><h2>${registro.id ? 'Editar' : 'Añadir'} ${def.uno}</h2>
      ${def.campos.map((c) => campoHTML(c, registro[c.n], opciones)).join('')}
      <p class="error" role="alert"></p>
      <div class="acciones"><button type="button" class="sec" data-cerrar>Cancelar</button><button>Guardar</button></div></form>`;
    $('#dialogo').showModal();
  }

  function confirmar(mensaje) {
    const d = $('#dialogo');
    d.innerHTML = `<form method="dialog"><h2>Confirmar eliminación</h2><p>${esc(mensaje)}</p><div class="acciones"><button class="sec" value="no">Cancelar</button><button class="peligro" value="si">Eliminar</button></div></form>`;
    d.returnValue = '';
    d.showModal();
    return new Promise((ok) => d.addEventListener('close', () => ok(d.returnValue === 'si'), { once: true }));
  }

  let reloj;
  function aviso(mensaje, mal) {
    const a = $('#aviso');
    a.textContent = mensaje;
    a.className = mal ? 'mal' : 'ok';
    clearTimeout(reloj);
    reloj = setTimeout(() => { a.className = ''; }, 5000);
  }

  return { menu, panel, seccion, listado, formulario, confirmar, aviso };
})();
