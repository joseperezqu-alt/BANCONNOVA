// controllers/solicitudesController.js

const db = require('../config/db');

// ─── DEUDOR: Crear solicitud ───────────────────────────────
async function crearSolicitud(req, res) {
  const { monto_solicitado, num_cuotas } = req.body;
  const id_deudor = req.usuario.id;

  if (!monto_solicitado || !num_cuotas)
    return res.status(400).json({ error: 'Monto y número de cuotas son requeridos' });

  if (monto_solicitado <= 0)
    return res.status(400).json({ error: 'El monto debe ser mayor a 0' });

  if (num_cuotas < 1 || num_cuotas > 48)
    return res.status(400).json({ error: 'El número de cuotas debe estar entre 1 y 48' });

  try {
    // Verificar que no tenga una solicitud pendiente activa
    const [pendientes] = await db.execute(
      `SELECT id_solicitud FROM solicitudes_prestamo
       WHERE id_deudor = ? AND estado = 'PENDIENTE'`,
      [id_deudor]
    );
    if (pendientes.length > 0)
      return res.status(409).json({ error: 'Ya tienes una solicitud pendiente de aprobación' });

    const [result] = await db.execute(
      `INSERT INTO solicitudes_prestamo (id_deudor, monto_solicitado, num_cuotas)
       VALUES (?, ?, ?)`,
      [id_deudor, monto_solicitado, num_cuotas]
    );

    res.status(201).json({
      mensaje: 'Solicitud enviada correctamente. El administrador la revisará pronto.',
      id_solicitud: result.insertId
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

// ─── DEUDOR: Ver sus solicitudes ───────────────────────────
async function misSolicitudes(req, res) {
  const id_deudor = req.usuario.id;
  try {
    const [rows] = await db.execute(
      `SELECT id_solicitud, monto_solicitado, num_cuotas, estado, fecha_solicitud, fecha_respuesta
       FROM solicitudes_prestamo
       WHERE id_deudor = ?
       ORDER BY fecha_solicitud DESC`,
      [id_deudor]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

// ─── ADMIN: Ver solicitudes pendientes ─────────────────────
async function solicitudesPendientes(req, res) {
  try {
    const [rows] = await db.execute(
      `SELECT s.id_solicitud, s.monto_solicitado, s.num_cuotas,
              s.estado, s.fecha_solicitud,
              d.id_deudor, d.nombres, d.apellidos,
              d.tipo_documento, d.numero_documento, d.telefono, d.email
       FROM solicitudes_prestamo s
       JOIN deudores d ON s.id_deudor = d.id_deudor
       WHERE s.estado = 'PENDIENTE'
       ORDER BY s.fecha_solicitud ASC`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

// ─── ADMIN: Aprobar solicitud → genera préstamo y cuotas ──
async function aprobarSolicitud(req, res) {
  const { id_solicitud } = req.params;
  const { porcentaje_interes, fecha_inicio } = req.body;
  const id_admin = req.usuario.id;

  if (porcentaje_interes === undefined || !fecha_inicio)
    return res.status(400).json({ error: 'porcentaje_interes y fecha_inicio son requeridos' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Obtener la solicitud
    const [sols] = await conn.execute(
      `SELECT * FROM solicitudes_prestamo WHERE id_solicitud = ? AND estado = 'PENDIENTE'`,
      [id_solicitud]
    );
    if (sols.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Solicitud no encontrada o ya procesada' });
    }
    const sol = sols[0];

    // Calcular valores del préstamo
    const monto        = parseFloat(sol.monto_solicitado);
    const interes      = parseFloat(porcentaje_interes);    // Ej: 0.05 = 5%
    const num_cuotas   = sol.num_cuotas;
    const monto_total  = monto * (1 + interes);
    const valor_cuota  = parseFloat((monto_total / num_cuotas).toFixed(2));

    // Calcular fecha fin esperada (cada cuota = una quincena)
    const inicio       = new Date(fecha_inicio);
    const fecha_fin    = calcularFechaFin(inicio, num_cuotas);

    // Insertar préstamo
    const [prestResult] = await conn.execute(
      `INSERT INTO prestamos
        (id_deudor, id_solicitud, monto_prestado, porcentaje_interes,
         total_cuotas, valor_cuota, monto_total, fecha_inicio, fecha_fin_esperada)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [sol.id_deudor, id_solicitud, monto, interes,
       num_cuotas, valor_cuota, monto_total,
       fecha_inicio, fecha_fin.toISOString().split('T')[0]]
    );
    const id_prestamo = prestResult.insertId;

    // Generar cuotas y quincenas automáticamente
    let fechaCuota = new Date(fecha_inicio);
    for (let i = 1; i <= num_cuotas; i++) {
      const fechaStr = fechaCuota.toISOString().split('T')[0];
      const id_quincena = await obtenerOCrearQuincena(conn, fechaCuota);

      await conn.execute(
        `INSERT INTO cuotas (id_prestamo, id_quincena, numero_cuota, valor_esperado, fecha_esperada)
         VALUES (?, ?, ?, ?, ?)`,
        [id_prestamo, id_quincena, i, valor_cuota, fechaStr]
      );

      fechaCuota = siguienteQuincena(fechaCuota);
    }

    // Actualizar solicitud a APROBADA
    await conn.execute(
      `UPDATE solicitudes_prestamo
       SET estado = 'APROBADA', fecha_respuesta = NOW(), aprobado_por = ?
       WHERE id_solicitud = ?`,
      [id_admin, id_solicitud]
    );

    await conn.commit();
    res.json({
      mensaje: 'Solicitud aprobada. Préstamo y cuotas generados correctamente.',
      id_prestamo,
      valor_cuota,
      monto_total
    });

  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Error al aprobar la solicitud' });
  } finally {
    conn.release();
  }
}

// ─── Helpers de fechas ─────────────────────────────────────

// Devuelve la siguiente fecha quincena (15 o fin de mes)
function siguienteQuincena(fecha) {
  const dia = fecha.getDate();
  const mes = fecha.getMonth();
  const anio = fecha.getFullYear();
  if (dia <= 15) {
    return new Date(anio, mes, 30);
  } else {
    return new Date(anio, mes + 1, 15);
  }
}

// Calcula fecha fin sumando N quincenas
function calcularFechaFin(inicio, numCuotas) {
  let fecha = new Date(inicio);
  for (let i = 0; i < numCuotas; i++) {
    fecha = siguienteQuincena(fecha);
  }
  return fecha;
}

// Busca o crea la quincena correspondiente a una fecha
async function obtenerOCrearQuincena(conn, fecha) {
  const dia  = fecha.getDate();
  const mes  = fecha.getMonth();
  const anio = fecha.getFullYear();

  let inicio, fin, nombre;
  if (dia <= 15) {
    inicio = new Date(anio, mes, 1);
    fin    = new Date(anio, mes, 15);
    nombre = `Primera quincena ${nombreMes(mes)} ${anio}`;
  } else {
    inicio = new Date(anio, mes, 16);
    fin    = new Date(anio, mes + 1, 0); // Último día del mes
    nombre = `Segunda quincena ${nombreMes(mes)} ${anio}`;
  }

  const inicioStr = inicio.toISOString().split('T')[0];
  const finStr    = fin.toISOString().split('T')[0];

  const [rows] = await conn.execute(
    'SELECT id_quincena FROM quincenas WHERE fecha_inicio = ? AND fecha_fin = ?',
    [inicioStr, finStr]
  );

  if (rows.length > 0) return rows[0].id_quincena;

  const [result] = await conn.execute(
    'INSERT INTO quincenas (nombre, fecha_inicio, fecha_fin) VALUES (?, ?, ?)',
    [nombre, inicioStr, finStr]
  );
  return result.insertId;
}

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
               'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
function nombreMes(idx) { return MESES[idx]; }

module.exports = { crearSolicitud, misSolicitudes, solicitudesPendientes, aprobarSolicitud };
