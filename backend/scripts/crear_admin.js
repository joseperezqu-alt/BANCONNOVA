// scripts/crear_admin.js
// Ejecutar UNA sola vez para crear el administrador:
//   node scripts/crear_admin.js
//
// Cambia el username y password antes de ejecutarlo.

const bcrypt = require('bcryptjs');
const mysql  = require('mysql2/promise');
require('dotenv').config();

const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'CambiaMePorUnaClaveSegura2026!';
const ADMIN_NOMBRE   = 'Manuel';

async function crearAdmin() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST,
    port:     process.env.DB_PORT,
    user:     process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  try {
    // Verificar que no exista ya un admin
    const [rows] = await conn.execute('SELECT id_admin FROM admin LIMIT 1');
    if (rows.length > 0) {
      console.log('⚠️  Ya existe un administrador. No se creó uno nuevo.');
      return;
    }

    const hash = await bcrypt.hash(ADMIN_PASSWORD, parseInt(process.env.BCRYPT_ROUNDS || 10));
    await conn.execute(
      'INSERT INTO admin (username, password_hash, nombre) VALUES (?, ?, ?)',
      [ADMIN_USERNAME, hash, ADMIN_NOMBRE]
    );

    console.log('✅ Administrador creado correctamente.');
    console.log(`   Usuario:    ${ADMIN_USERNAME}`);
    console.log(`   Contraseña: ${ADMIN_PASSWORD}`);
    console.log('   ⚠️  Guarda estas credenciales en un lugar seguro.');

  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    await conn.end();
  }
}

crearAdmin();
