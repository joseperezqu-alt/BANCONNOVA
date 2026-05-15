// routes/index.js
// Todas las rutas del sistema BANCNNOVA

const express  = require('express');
const router   = express.Router();
const auth     = require('../middleware/auth');

const {
  loginAdmin, registroDeudor, loginDeudor
} = require('../controllers/authController');

const {
  crearSolicitud, misSolicitudes,
  solicitudesPendientes, aprobarSolicitud
} = require('../controllers/solicitudesController');

const {
  tablaQuincena, listarQuincenas, actualizarBandera,
  registrarPago, agregarComentario, verComentarios,
  dashboard, miPrestamo, prestamoPublico
} = require('../controllers/tablaController');

// ─── AUTH ─────────────────────────────────────────────────
router.post('/auth/admin/login',     loginAdmin);
router.post('/auth/deudor/registro', registroDeudor);
router.post('/auth/deudor/login',    loginDeudor);

// ─── SOLICITUDES ──────────────────────────────────────────
// Deudor: crear y ver sus solicitudes
router.post('/solicitudes',       auth('deudor'), crearSolicitud);
router.get('/solicitudes/mias',   auth('deudor'), misSolicitudes);

// Admin: ver pendientes y aprobar
router.get('/solicitudes/pendientes',        auth('admin'), solicitudesPendientes);
router.put('/solicitudes/:id_solicitud/aprobar', auth('admin'), aprobarSolicitud);

// ─── TABLA QUINCENAL (ADMIN) ───────────────────────────────
router.get('/quincenas',                      auth('admin'), listarQuincenas);
router.get('/quincenas/:id_quincena/tabla',   auth('admin'), tablaQuincena);
router.get('/quincenas/:id_quincena/dashboard', auth('admin'), dashboard);

// ─── CUOTAS (ADMIN) ───────────────────────────────────────
router.put('/cuotas/:id_cuota/bandera',       auth('admin'), actualizarBandera);
router.post('/cuotas/:id_cuota/pago',         auth('admin'), registrarPago);
router.post('/cuotas/:id_cuota/comentarios',  auth('admin'), agregarComentario);
router.get('/cuotas/:id_cuota/comentarios',   auth('admin'), verComentarios);

// ─── DEUDOR: Ver su préstamo ──────────────────────────────
router.get('/mi-prestamo', auth('deudor'), miPrestamo);

// ─── PÚBLICO: Préstamo por link ───────────────────────────
router.get('/prestamo/:id_prestamo', prestamoPublico);

module.exports = router;
