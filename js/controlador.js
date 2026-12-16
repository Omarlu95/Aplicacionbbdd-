// Controlador: conecta los eventos con el Modelo y la Vista
const Controlador = (() => {
  let actual = 'inicio', editando = null;
  const def = () => Modelo.tablas[actual];
  const refrescar = () => Vista.listado(def(), Modelo.listar(actual, document.querySelector('#buscar').value));

  function ir(destino) {
    actual = destino;
    Vista.menu(Modelo.tablas, actual);
    if (actual === 'inicio') return Vista.panel(Modelo.estadisticas(), Modelo.tablas.ventas);
    Vista.seccion(def());
    refrescar();
  }

  function abrirFormulario(id) {
    editando = id;
    const registro = id ? Modelo.obtener(actual, id) : {};
    const opciones = {};
    for (const c of def().campos.filter((c) => c.tipo === 'select')) {
      opciones[c.n] = Modelo.listar(c.tabla);
      if (!opciones[c.n].length) return Vista.aviso(`Primero debes añadir al menos un ${Modelo.tablas[c.tabla].uno}.`, true);
    }
    if (actual === 'ventas') {
      const ahora = new Date();
      const local = new Date(ahora - ahora.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
      registro.fecha_venta = (registro.fecha_venta || local).replace(' ', 'T');
    }
    Vista.formulario(def(), registro, opciones);
  }

  async function borrar(id) {
    if (!(await Vista.confirmar(`¿Seguro que quieres eliminar el registro ${id} de ${def().titulo.toLowerCase()}? Esta acción no se puede deshacer.`))) return;
    try {
      await Modelo.eliminar(actual, id);
      refrescar();
      Vista.aviso('Registro eliminado.');
    } catch (e) { Vista.aviso(e.message, true); }
  }

  function iniciar() {
    document.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.ir) ir(d.ir);
      else if ('nuevo' in d) abrirFormulario(null);
      else if (d.editar) abrirFormulario(Number(d.editar));
      else if (d.borrar) borrar(Number(d.borrar));
      else if ('cerrar' in d) document.querySelector('#dialogo').close();
    });
    document.addEventListener('input', (ev) => {
      if (ev.target.id === 'buscar') refrescar();
      // Al elegir un producto en una venta, se propone su precio actual
      if (ev.target.name === 'producto_id' && ev.target.value) {
        ev.target.form.precio_unitario.value = Modelo.obtener('productos', Number(ev.target.value)).precio;
      }
    });
    document.addEventListener('submit', async (ev) => {
      if (ev.target.method === 'dialog') return;
      ev.preventDefault();
      const form = ev.target;
      const boton = form.querySelector('button:not([type])');
      const error = form.querySelector('.error');
      // badInput: texto no numérico o fecha incompleta
      const malo = [...form.elements].find((e) => e.validity.badInput);
      if (malo) { error.textContent = 'Revisa los campos con valores incompletos o no válidos.'; return malo.focus(); }
      boton.disabled = true;
      try {
        await Modelo.guardar(actual, Object.fromEntries(new FormData(form)), editando);
        document.querySelector('#dialogo').close();
        refrescar();
        Vista.aviso('Registro guardado.');
      } catch (e) {
        error.textContent = e.message;
        boton.disabled = false;
      }
    });
    ir('inicio');
  }

  return { iniciar };
})();
