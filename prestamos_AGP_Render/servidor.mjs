
/* ============================================================
   servidor.mjs · Préstamos del laboratorio
   Servidor web local y en la nube con Node.js
   ============================================================ */

// ===== SECCIÓN 1 · MÓDULOS DE NODE =====
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { atenderApi, enviarJSON, leerJSON } from './api.mjs';

// ===== SECCIÓN 2 · CONFIGURACIÓN =====

// Cargar el archivo .env si existe.
// Permite funcionar en Render sin necesitar dicho archivo.
try {
  process.loadEnvFile();
} catch (error) {
  if (error.code !== 'ENOENT') {
    throw error;
  }
}

// Puerto compatible con Render y servidor local.
const PUERTO = Number(process.env.PORT || 3000);

// Carpeta pública.
const CARPETA_PUBLICA = path.join(import.meta.dirname, 'public');

// Tipos de contenido.
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Página de error 404.
const PAGINA_404 = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>404 · No encontrado</title>
  <link rel="stylesheet" href="/estilos.css">
</head>
<body>
  <main>
    <section>
      <h1>404 · Página no encontrada</h1>
      <p>Ese archivo no existe en la carpeta public del servidor.</p>
      <a href="/">Volver a la aplicación</a>
    </section>
  </main>
</body>
</html>`;

// Contraseña del encargado.
// Se obtiene del archivo .env o de las variables de Render.
const CLAVE_ENCARGADO = process.env.CLAVE_ENCARGADO;

if (!CLAVE_ENCARGADO) {
  console.log('Falta configurar CLAVE_ENCARGADO');
  process.exit(1);
}

// Sesiones activas.
const sesiones = new Set();

console.log('Carpeta pública:', CARPETA_PUBLICA);

// ===== SECCIÓN 3 · FUNCIONES =====

// Enviar respuesta al navegador.
function responder(respuesta, codigo, tipo, contenido) {
  respuesta.writeHead(codigo, { 'Content-Type': tipo });
  respuesta.end(contenido);
}

// Registrar las peticiones.
function registrar(codigo, metodo, ruta) {
  const hora = new Date().toLocaleTimeString('es-MX');
  console.log(`[${hora}] ${codigo} ${metodo} ${ruta}`);
}

// Buscar la cookie de sesión.
function leerSesion(peticion) {
  const galletas = (peticion.headers.cookie ?? '').split(';');

  for (const galleta of galletas) {
    const partes = galleta.trim().split('=');

    if (partes[0] === 'sesion') {
      return partes[1];
    }
  }

  return '';
}

// Comprobar si existe una sesión activa.
function tieneSesion(peticion) {
  return sesiones.has(leerSesion(peticion));
}

// ===== SECCIÓN 4 · ATENDER CADA PETICIÓN =====

const servidor = http.createServer(async (peticion, respuesta) => {
  try {

    // --- 4.1 LEER LA RUTA ---

    const direccion = new URL(
      peticion.url,
      `http://localhost:${PUERTO}`
    );

    let ruta = decodeURIComponent(direccion.pathname);

    if (ruta === '/') {
      ruta = '/index.html';
    }

    // --- 4.1-A SESIÓN DEL ENCARGADO ---

    // Iniciar sesión.
    if (ruta === '/api/entrar' && peticion.method === 'POST') {

      const datos = await leerJSON(peticion);

      if (datos.clave !== CLAVE_ENCARGADO) {
        enviarJSON(respuesta, 401, {
          error: 'Clave incorrecta.'
        });

        registrar(401, peticion.method, ruta);
        return;
      }

      const id = randomUUID();
      sesiones.add(id);

      respuesta.setHeader(
        'Set-Cookie',
        `sesion=${id}; HttpOnly; SameSite=Strict; Path=/`
      );

      enviarJSON(respuesta, 200, { activa: true });
      registrar(200, peticion.method, ruta);
      return;
    }

    // Cerrar sesión.
    if (ruta === '/api/salir' && peticion.method === 'POST') {

      sesiones.delete(leerSesion(peticion));

      respuesta.setHeader(
        'Set-Cookie',
        'sesion=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'
      );

      enviarJSON(respuesta, 200, { activa: false });
      registrar(200, peticion.method, ruta);
      return;
    }

    // Comprobar el estado de la sesión.
    if (ruta === '/api/sesion') {

      enviarJSON(respuesta, 200, {
        activa: tieneSesion(peticion)
      });

      registrar(200, peticion.method, ruta);
      return;
    }

    // --- 4.1-B API PROTEGIDA ---

    if (ruta.startsWith('/api/')) {

      if (!tieneSesion(peticion)) {

        enviarJSON(respuesta, 401, {
          error: 'Primero inicia sesión.'
        });

        registrar(401, peticion.method, ruta);
        return;
      }

      const codigo = await atenderApi(
        peticion,
        respuesta,
        ruta
      );

      registrar(codigo, peticion.method, ruta);
      return;
    }

    // --- 4.2 UBICAR EL ARCHIVO ---

    const archivo = path.join(CARPETA_PUBLICA, ruta);

    // Evitar el acceso a archivos privados.
    if (!archivo.startsWith(CARPETA_PUBLICA + path.sep)) {

      responder(
        respuesta,
        403,
        'text/plain; charset=utf-8',
        '403 · Acceso prohibido'
      );

      registrar(403, peticion.method, ruta);
      return;
    }

    // --- 4.3 LEER Y ENVIAR EL ARCHIVO ---

    const contenido = await readFile(archivo);

    const tipo =
      TIPOS[path.extname(archivo)] ??
      'application/octet-stream';

    responder(respuesta, 200, tipo, contenido);
    registrar(200, peticion.method, ruta);

  } catch {

    // --- 4.4 ERROR 404 ---

    responder(
      respuesta,
      404,
      'text/html; charset=utf-8',
      PAGINA_404
    );

    registrar(404, peticion.method, peticion.url);
  }
});

// ===== SECCIÓN 5 · INICIO =====

// Servidor compatible con Render.
servidor.listen(PUERTO, '0.0.0.0', () => {
  console.log(`Servidor listo en el puerto ${PUERTO}`);
  console.log('Aplicación iniciada correctamente');
  console.log('Para detenerlo presiona Ctrl + C');
});
