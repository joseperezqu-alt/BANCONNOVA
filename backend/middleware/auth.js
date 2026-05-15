// middleware/auth.js
// Verifica el token JWT en cada request protegido.
// Uso: router.get('/ruta', auth('admin'), controller)
//      router.get('/ruta', auth('deudor'), controller)

const jwt = require('jsonwebtoken');

function auth(rolRequerido) {
  return (req, res, next) => {
    const header = req.headers['authorization'];
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token no proporcionado' });
    }

    const token = header.split(' ')[1];
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);

      // Verificar que el rol del token coincide con el requerido
      if (payload.rol !== rolRequerido) {
        return res.status(403).json({ error: 'Acceso no autorizado para este rol' });
      }

      req.usuario = payload; // { id, rol, username/email }
      next();
    } catch (err) {
      return res.status(401).json({ error: 'Token inválido o expirado' });
    }
  };
}

module.exports = auth;
