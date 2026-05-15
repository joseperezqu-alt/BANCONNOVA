// controllers/authController.js

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const db     = require('../config/db');

// ─── LOGIN ADMIN ───────────────────────────────────────────
async function loginAdmin(req, res) {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: 'Usuario y contraseña requeridos' });

  try {
    const [rows] = await db.execute(
      'SELECT id_admin, username, password_hash, nombre FROM admin WHERE username = ?',
      [username]
    );
    if (rows.length === 0)
      return res.status(401).json({ error: 'Credenciales incorrectas' });

    const admin = rows[0];
    const valido = await bcrypt.compare(password, admin.password_hash);
    if (!valido)
      return res.status(401).json({ error: 'Credenciales incorrectas' });

    // Actualizar último acceso
    await db.execute(
      'UPDATE admin SET ultimo_acceso = NOW() WHERE id_admin = ?',
      [admin.id_admin]
    );

    const token = jwt.sign(
      { id: admin.id_admin, rol: 'admin', username: admin.username },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({ token, nombre: admin.nombre, rol: 'admin' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

// ─── REGISTRO DEUDOR ───────────────────────────────────────
async function registroDeudor(req, res) {
  const {
    nombres, apellidos, tipo_documento, numero_documento,
    telefono, direccion, email, password
  } = req.body;

  // Validar campos requeridos
  const campos = { nombres, apellidos, tipo_documento, numero_documento, telefono, direccion, email, password };
  for (const [campo, valor] of Object.entries(campos)) {
    if (!valor || String(valor).trim() === '')
      return res.status(400).json({ error: `El campo ${campo} es requerido` });
  }

  if (!['CC', 'CE'].includes(tipo_documento))
    return res.status(400).json({ error: 'Tipo de documento inválido. Use CC o CE' });

  if (password.length < 8)
    return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });

  try {
    // Verificar duplicados
    const [existe] = await db.execute(
      'SELECT id_deudor FROM deudores WHERE email = ? OR numero_documento = ?',
      [email, numero_documento]
    );
    if (existe.length > 0)
      return res.status(409).json({ error: 'El correo o documento ya está registrado' });

    const hash = await bcrypt.hash(password, parseInt(process.env.BCRYPT_ROUNDS || 10));

    await db.execute(
      `INSERT INTO deudores
        (nombres, apellidos, tipo_documento, numero_documento, telefono, direccion, email, password_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [nombres.trim(), apellidos.trim(), tipo_documento, numero_documento.trim(),
       telefono.trim(), direccion.trim(), email.trim().toLowerCase(), hash]
    );

    res.status(201).json({ mensaje: 'Cuenta creada correctamente. Ya puedes iniciar sesión.' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

// ─── LOGIN DEUDOR ──────────────────────────────────────────
async function loginDeudor(req, res) {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Correo y contraseña requeridos' });

  try {
    const [rows] = await db.execute(
      'SELECT id_deudor, nombres, apellidos, password_hash, estado FROM deudores WHERE email = ?',
      [email.trim().toLowerCase()]
    );
    if (rows.length === 0)
      return res.status(401).json({ error: 'Credenciales incorrectas' });

    const deudor = rows[0];

    if (deudor.estado !== 'ACTIVO')
      return res.status(403).json({ error: 'Tu cuenta está inactiva o bloqueada' });

    const valido = await bcrypt.compare(password, deudor.password_hash);
    if (!valido)
      return res.status(401).json({ error: 'Credenciales incorrectas' });

    await db.execute(
      'UPDATE deudores SET ultimo_acceso = NOW() WHERE id_deudor = ?',
      [deudor.id_deudor]
    );

    const token = jwt.sign(
      { id: deudor.id_deudor, rol: 'deudor', email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      token,
      nombre: `${deudor.nombres} ${deudor.apellidos}`,
      rol: 'deudor'
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

module.exports = { loginAdmin, registroDeudor, loginDeudor };
