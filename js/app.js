// Punto de entrada
(async () => {
  try {
    await BaseDatos.iniciar();
    Controlador.iniciar();
  } catch (e) {
    document.querySelector('#contenido').textContent = 'No se pudo iniciar la aplicación: ' + e.message;
  }
})();
