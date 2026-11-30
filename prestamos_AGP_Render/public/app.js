/* ============================================================
   app.js · Préstamos del laboratorio
   Actividad 7 · Primer comportamiento con JavaScript
   ============================================================ */

// ===== SECCIÓN 1 · REFERENCIAS A LA PÁGINA =====
// querySelector busca UN elemento usando un selector CSS (# = id).
const formulario = document.querySelector('#prestamo');
const mensaje = document.querySelector('#mensaje');
const lista = document.querySelector('#registros');
const total = document.querySelector('#total');
// NUEVO (A10) · Elementos del acceso del encargado.
const formularioEntrar = document.querySelector('#entrar');
const avisoAcceso = document.querySelector('#aviso-acceso');
const botonSalir = document.querySelector('#salir');
const seccionAcceso = document.querySelector('#acceso');
const seccionCaptura = document.querySelector('#captura');
const seccionLista = document.querySelector('#lista');
// NUEVO (A12) · Aviso de la lista (devolver y eliminar).
const avisoLista = document.querySelector('#aviso-lista');
// NUEVO (A13) · Campo de búsqueda (ya existía desde la Actividad 5).
const buscar = document.querySelector('#buscar');

const filtroEstado = document.querySelector('#filtroEstado');
filtroEstado.addEventListener('change', mostrarPrestamos);

const orden = document.querySelector('#orden');
orden.addEventListener('change', mostrarPrestamos);

// Comprobación: si ves este texto en la Consola, app.js sí se cargó.
console.log('app.js cargado', formulario);

// ===== SECCIÓN 2 · DATOS EN MEMORIA (Paso 6) =====
// A10: el arreglo es una COPIA de lo que responde el servidor (por eso let).
let prestamos = [];

// ===== SECCIÓN 3 · FUNCIONES (Pasos 5 y 7) =====
// Validación (RF02): recibe un texto YA recortado y responde true o false.
function textoValido(texto) {
  return texto.length >= 2 && texto.length <= 60;
}

// Mensajes: escribe en <p id="mensaje"> con la clase ok (verde) o error (rojo).
// A10: destino permite escribir también en el aviso del acceso.
function avisar(texto, tipo, destino = mensaje) {
  destino.textContent = texto;
  destino.className = tipo;
}

// Renderizado: dibuja en la página lo que hay en el arreglo.
function mostrarPrestamos() {
  lista.replaceChildren();                // borra las filas anteriores

  const texto = buscar.value.trim().toLowerCase();
const visibles = prestamos.filter((prestamo) =>
    (
        prestamo.material.toLowerCase().includes(texto) ||
        prestamo.alumno.toLowerCase().includes(texto)
    ) &&
    (
        filtroEstado.value === 'todos' ||
        prestamo.estado === filtroEstado.value
    )
);
if (orden.value === 'material') {
     visibles.sort((a, b) =>
      a.material.localeCompare(b.material, 'es')
  );
} else if (orden.value === 'alumno') {
  visibles.sort((a, b) =>
      a.alumno.localeCompare(b.alumno, 'es')
  );
} else {
  visibles.sort((a, b) => a.id - b.id);
}
  for (const prestamo of visibles) {      // A13: recorre solo los visibles
    const fila = document.createElement('li');
    const info = document.createElement('span');
    const estado = document.createElement('span');

    info.textContent = `${prestamo.id}. ${prestamo.material} · ${prestamo.alumno} · Cantidad: ${prestamo.cantidad} · ${prestamo.fecha || 'Sin fecha'}`;
    estado.textContent = prestamo.estado;
    estado.className = `estado ${prestamo.estado}`;     // A12: estado pendiente o devuelto
    fila.className = prestamo.estado;                    // A12: la fila también cambia de color

    // NUEVO (A12) · Botón para alternar el estado. Cada botón RECUERDA su préstamo.
    const botonEstado = document.createElement('button');
    botonEstado.type = 'button';
    botonEstado.className = 'btn btn-sm btn-outline-success';
    botonEstado.textContent = prestamo.estado === 'pendiente' ? 'Marcar devuelto' : 'Marcar pendiente';
    botonEstado.addEventListener('click', () => alternarEstado(prestamo));

    // NUEVO (A12) · Botón para eliminar (pide confirmación antes).
    const botonEliminar = document.createElement('button');
    botonEliminar.type = 'button';
    botonEliminar.className = 'btn btn-sm btn-outline-danger';
    botonEliminar.textContent = 'Eliminar';
    botonEliminar.addEventListener('click', () => eliminar(prestamo));

    // NUEVO (A12) · Contenedor: el estado y los botones van juntos a la derecha.
    const acciones = document.createElement('span');
    acciones.className = 'acciones';
    acciones.append(estado, botonEstado, botonEliminar);

    fila.append(info, acciones);          // A12: info a la izquierda, acciones a la derecha
    lista.append(fila);                   // el li va dentro del ul
  }

  // NUEVO (A13) · Si la búsqueda no encuentra nada, se avisa dentro de la lista.
  if (visibles.length === 0 && prestamos.length > 0) {
    const vacio = document.createElement('li');
    vacio.className = 'vacio';
    vacio.textContent = `Ningún préstamo coincide con «${buscar.value.trim()}».`;
    lista.append(vacio);
  }

  // NUEVO (A13) · Resumen: cuántos se ven, cuántos pendientes y cuántos devueltos.
  let pendientes = 0;
  for (const prestamo of prestamos) {
    if (prestamo.estado === 'pendiente') {
      pendientes++;
    }
  }
  const devueltos = prestamos.length - pendientes;
  total.textContent = `Mostrando ${visibles.length} de ${prestamos.length} préstamos · Pendientes: ${pendientes} · Devueltos: ${devueltos}`;
}

// NUEVO (A10) · pedir(): envía una petición al servidor y regresa { codigo, cuerpo }.
async function pedir(metodo, ruta, datos) {
  const opciones = { method: metodo, headers: { 'Content-Type': 'application/json' } };
  if (datos !== undefined) {
    opciones.body = JSON.stringify(datos);              // el objeto viaja como texto JSON
  }
  const respuesta = await fetch(ruta, opciones);
  const cuerpo = await respuesta.json();                // el texto JSON vuelve a ser objeto
  return { codigo: respuesta.status, cuerpo: cuerpo };
}

// NUEVO (A10) · cargarPrestamos(): pide la lista al servidor y la dibuja.
async function cargarPrestamos() {
  const resultado = await pedir('GET', '/api/prestamos');
  if (resultado.codigo === 401) {                       // la sesión ya no existe
    mostrarSesion(false);
    return;
  }
  prestamos = resultado.cuerpo.prestamos;
  mostrarPrestamos();
}

// NUEVO (A10) · mostrarSesion(): con sesión se ve la app; sin sesión, solo el acceso.
function mostrarSesion(activa) {
  seccionAcceso.hidden = activa;
  seccionCaptura.hidden = !activa;
  seccionLista.hidden = !activa;
  botonSalir.hidden = !activa;
}

// NUEVO (A12) · Si el servidor respondió 401, regresa al acceso.
// Responde true si la sesión terminó (para detener la función que la llamó).
function sesionVencida(resultado) {
  if (resultado.codigo !== 401) {
    return false;
  }
  mostrarSesion(false);
  avisar('Tu sesión terminó. Vuelve a entrar.', 'error', avisoAcceso);
  return true;
}

// NUEVO (A12) · alternarEstado(): cambia el préstamo pulsado de pendiente a devuelto o al revés (RF04).
async function alternarEstado(prestamo) {
  const nuevoEstado = prestamo.estado === 'pendiente' ? 'devuelto' : 'pendiente';
  const resultado = await pedir('PATCH', `/api/prestamos/${prestamo.id}`, { estado: nuevoEstado });
  if (sesionVencida(resultado)) {
    return;
  }
  if (resultado.codigo !== 200) {
    avisar(resultado.cuerpo.error, 'error', avisoLista);   // 400 o 404 del servidor
    await cargarPrestamos();                               // la lista vuelve a ser la del servidor
    return;
  }
  avisar(`Préstamo ${prestamo.id} marcado como ${nuevoEstado}.`, 'ok', avisoLista);
  await cargarPrestamos();
}

// NUEVO (A12) · eliminar(): baja del préstamo SOLO si el encargado confirma (RF05).
async function eliminar(prestamo) {
  const confirmado = confirm(`¿Eliminar el préstamo ${prestamo.id}: ${prestamo.material} · ${prestamo.alumno}?\nEsta acción no se puede deshacer.`);
  if (!confirmado) {
    avisar('Baja cancelada: el préstamo se conserva.', 'ok', avisoLista);
    return;                                                // Cancelar: no se envía nada al servidor
  }
  const resultado = await pedir('DELETE', `/api/prestamos/${prestamo.id}`);
  if (sesionVencida(resultado)) {
    return;
  }
  if (resultado.codigo !== 200) {
    avisar(resultado.cuerpo.error, 'error', avisoLista);   // 404: ya no existía
    await cargarPrestamos();
    return;
  }
  avisar(`Préstamo ${prestamo.id} eliminado.`, 'ok', avisoLista);
  await cargarPrestamos();
}

// ===== SECCIÓN 4 · EVENTO SUBMIT (Pasos 3 a 8) =====
// Se ejecuta al pulsar «Guardar préstamo» o al presionar Enter en un campo.
formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();                // NO recargar la página

  // --- 4.1 LEER los campos (Paso 4) ---
  const datos = new FormData(formulario);
  const material = String(datos.get('material')).trim();
  const alumno = String(datos.get('alumno')).trim();
  const cantidad = Number(datos.get('cantidad'));

  // --- 4.2 VALIDAR (Paso 5) ---
  if (!textoValido(material) || !textoValido(alumno)) {
    avisar('Escribe material y alumno con 2 a 60 caracteres, sin contar los espacios.', 'error');
    return;                               // DETIENE la función: no se guarda nada
  }

  // --- 4.3 GUARDAR en el SERVIDOR (A10) ---
  const resultado = await pedir('POST', '/api/prestamos', {
    material: material,
    alumno: alumno,
    cantidad: cantidad
});
  if (resultado.codigo === 401) {
    mostrarSesion(false);
    avisar('Tu sesión terminó. Vuelve a entrar.', 'error', avisoAcceso);
    return;
  }
  if (resultado.codigo !== 201) {
    avisar(resultado.cuerpo.error, 'error');               // mensaje que escribió el servidor (400)
    return;
  }

  // --- 4.4 MOSTRAR la lista (A10: se vuelve a pedir al servidor) ---
  await cargarPrestamos();

  // --- 4.5 LIMPIAR y avisar (Paso 8) ---
  formulario.reset();                     // limpia los campos
  formulario.elements.material.focus();   // el cursor regresa a Material
  avisar(`Préstamo guardado: ${material} para ${alumno}.`, 'ok');
});

// ===== SECCIÓN 4-A · ACCESO DEL ENCARGADO (A10) =====
// Entrar: envía la clave; si el servidor responde 200, se muestra la aplicación.
formularioEntrar.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const clave = new FormData(formularioEntrar).get('clave');
  const resultado = await pedir('POST', '/api/entrar', { clave: clave });
  formularioEntrar.reset();                             // la clave no se queda escrita

  if (resultado.codigo !== 200) {
    avisar(resultado.cuerpo.error, 'error', avisoAcceso);   // 401 · Clave incorrecta
    return;
  }
  avisar('', '', avisoAcceso);
  mostrarSesion(true);
  await cargarPrestamos();
});

// Salir: el servidor borra la sesión y la página vuelve al acceso.
botonSalir.addEventListener('click', async () => {
  await pedir('POST', '/api/salir');
  prestamos = [];
  buscar.value = '';                      // A13: la búsqueda no se queda escrita
  avisar('', '', avisoLista);             // A13: se borra el aviso de la lista
  mostrarPrestamos();
  avisar('Sesión cerrada.', 'ok', avisoAcceso);
  mostrarSesion(false);
});

// ===== SECCIÓN 4-B · BÚSQUEDA (A13) =====
// input: se dispara con CADA letra que se escribe o se borra (también con la ✕ del campo).
// No se pide nada al servidor: se filtra la copia que ya está en el arreglo prestamos.
buscar.addEventListener('input', mostrarPrestamos);

// ===== SECCIÓN 5 · INICIO (Paso 7) =====
// A10: al abrir la página se pregunta al servidor si ya hay sesión.
async function iniciar() {
  const resultado = await pedir('GET', '/api/sesion');
  mostrarSesion(resultado.cuerpo.activa);
  if (resultado.cuerpo.activa) {
    await cargarPrestamos();
  }
}

iniciar();
const botonModo = document.querySelector('#modoOscuro');

document.body.classList.toggle(
    'oscuro',
    localStorage.getItem('tema') === 'oscuro'
);

botonModo.addEventListener('click', () => {
    document.body.classList.toggle('oscuro');

    const tema = document.body.classList.contains('oscuro')
        ? 'oscuro'
        : 'claro';

    localStorage.setItem('tema', tema);
});
