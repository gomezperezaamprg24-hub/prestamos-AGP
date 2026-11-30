/* ============================================================
   datos.mjs · Préstamos del laboratorio
   Actividad 11 · Guarda los préstamos en una base de datos SQLite.
   La base vive en datos/prestamos.sqlite, FUERA de public.
   ============================================================ */

// ===== SECCIÓN 1 · MÓDULOS =====
import { DatabaseSync } from 'node:sqlite';            // SQLite ya viene incluido en Node 24
import { mkdirSync } from 'node:fs';                   // crea carpetas
import path from 'node:path';                          // arma rutas de carpetas

// ===== SECCIÓN 2 · CONEXIÓN Y TABLA =====
// La carpeta datos está junto a servidor.mjs, NO dentro de public.
const CARPETA_DATOS = path.join(import.meta.dirname, 'datos');
mkdirSync(CARPETA_DATOS, { recursive: true });         // si ya existe, no pasa nada

// Abre la base (si el archivo no existe, SQLite lo crea vacío).
const db = new DatabaseSync(path.join(CARPETA_DATOS, 'prestamos.sqlite'));

// Crea la tabla UNA vez. Las restricciones protegen los datos aunque falle el código.
db.exec(`
    CREATE TABLE IF NOT EXISTS prestamos (
        id       INTEGER PRIMARY KEY AUTOINCREMENT,
        material TEXT NOT NULL CHECK (length(material) BETWEEN 2 AND 60),
        alumno   TEXT NOT NULL CHECK (length(alumno) BETWEEN 2 AND 60),
        estado   TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'devuelto'))
    )
`);
const columnas = db.prepare(
    'PRAGMA table_info(prestamos)'
).all();

if (!columnas.some(c => c.name === 'fecha')) {
    db.exec('ALTER TABLE prestamos ADD COLUMN fecha TEXT');
}
// NUEVO: Columna de cantidad
if (!columnas.some(c => c.name === 'cantidad')) {
    db.exec(`
        ALTER TABLE prestamos
        ADD COLUMN cantidad INTEGER NOT NULL
        DEFAULT 1 CHECK (cantidad BETWEEN 1 AND 100)
    `);
}
// ===== SECCIÓN 3 · CONSULTAS PREPARADAS =====
// Los signos ? son PARÁMETROS: SQLite pone ahí los datos de forma segura.
const consultaListar = db.prepare('SELECT id, material, alumno, estado, fecha, cantidad FROM prestamos ORDER BY id');
const consultaInsertar = db.prepare('INSERT INTO prestamos (material, alumno, fecha, cantidad) VALUES (?, ?, ?, ?)');
const consultaPorId = db.prepare('SELECT id, material, alumno, estado, fecha, cantidad FROM prestamos WHERE id = ?');
// NUEVO (A12) · UPDATE: cambia el estado de UN préstamo (el del id).
const consultaCambiarEstado = db.prepare('UPDATE prestamos SET estado = ? WHERE id = ?');
// NUEVO (A12) · DELETE: borra UN préstamo (el del id).
const consultaEliminar = db.prepare('DELETE FROM prestamos WHERE id = ?');

// ===== SECCIÓN 4 · FUNCIONES QUE USA api.mjs =====
// Mismos nombres que en la Actividad 10: api.mjs no se entera del cambio.
export function listarPrestamos() {
    return consultaListar.all();                       // SELECT: regresa un arreglo de objetos
}

export function agregarPrestamo(material, alumno, cantidad) {
    const fecha = new Date().toLocaleDateString('es-MX');
    const resultado = consultaInsertar.run(
        material, alumno, fecha, cantidad
    );
    return consultaPorId.get(resultado.lastInsertRowid);
}

// NUEVO (A12) · Cambia el estado y regresa el préstamo actualizado.
// Si ningún registro tiene ese id, regresa null (api.mjs responderá 404).
export function cambiarEstado(id, estado) {
    const resultado = consultaCambiarEstado.run(estado, id);        // UPDATE
    if (resultado.changes === 0) {
        return null;                                                // no existe ese id
    }
    return consultaPorId.get(id);
}

// NUEVO (A12) · Elimina el préstamo. Regresa true si se borró y false si no existía.
export function eliminarPrestamo(id) {
    const resultado = consultaEliminar.run(id);                     // DELETE
    return resultado.changes === 1;
}
