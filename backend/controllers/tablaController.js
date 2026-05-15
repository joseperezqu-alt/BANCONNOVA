// controllers/tablaController.js

const db = require('../config/db');

// ─── ADMIN: Tabla quincenal ────────────────────────────────
async function tablaQuincena(req, res) {
  const { id_quincena } = req.params;
  try {
    const [filas] = await db.execute(
      `SELECT * FROM vista_tabla_quincena WHERE id_quincena = ?`,
      [id_quincena]
    );

    // Totales del pie de tabla
    const total_esperado = filas.reduce((s, f) => s + parseFloat(f.valor_esperado), 0);
    const total_real     = filas.reduce((s, f) => s + parseFloat(f.total_pagado), 0);

    res.json({ filas, total_esperado, total_real, diferencia: total_esperado - total_real });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al obtener tabla' });
  }
}

// ─── ADMIN: Listar quincenas disponibles ───────────────────
async function listarQuincenas(req, res) {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM quincenas ORDER BY fecha_inicio DESC'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error al listar quincenas' });
  }
}

// ─── ADMIN: Actualizar bandera de una cuota ────────────────
async function actualizarBandera(req, res) {
  const { id_cuota } = req.params;
  const { bandera }  = req.body;
  const banderas_validas = ['PENDIENTE','PAGO','NO_PAGO','ABONO','IMPUESTO'];

  if (!banderas_validas.includes(bandera))
    return res.status(400).json({ error: 'Bandera inválida' });

  try {
    await db.execute(
      'UPDATE cuotas SET bandera = ? WHERE id_cuota = ?',
      [bandera, id_cuota]
    );
    res.json({ mensaje: 'Bandera actualizada' });
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar bandera' });
  }
}

// ─── ADMIN: Registrar pago ────────────────────────────────
async function registrarPago(req, res) {
  const { id_cuota } = req.params;
  const { monto_pagado, fecha_pago, metodo_pago, notas } = req.body;
  const id_admin = req.usuario.id;

  if (!monto_pagado || !fecha_pago)
    return res.status(400).json({ error: 'monto_pagado y fecha_pago son requeridos' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Obtener cuota para validar el monto
    const [cuotas] = await conn.execute(
      'SELECT valor_esperado FROM cuotas WHERE id_cuota = ?',
      [id_cuota]
    );
    if (cuotas.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Cuota no encontrada' });
    }

    // Verificar que el pago no exceda lo adeudado
    const [pagados] = await conn.execute(
      'SELECT COALESCE(SUM(monto_pagado), 0) AS total FROM pagos WHERE id_cuota = ?',
      [id_cuota]
    );
    const ya_pagado   = parseFloat(pagados[0].total);
    const esperado    = parseFloat(cuotas[0].valor_esperado);
    const nuevo_total = ya_pagado + parseFloat(monto_pagado);

    if (nuevo_total > esperado)
      return res.status(400).json({
        error: `El pago excede el saldo pendiente. Pendiente: $${(esperado - ya_pagado).toFixed(2)}`
      });

    // Registrar el pago
    await conn.execute(
      `INSERT INTO pagos (id_cuota, monto_pagado, fecha_pago, metodo_pago, registrado_por, notas)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id_cuota, monto_pagado, fecha_pago, metodo_pago || 'EFECTIVO', id_admin, notas || null]
    );

    // Actualizar bandera automáticamente
    let nueva_bandera = 'ABONO';
    if (nuevo_total >= esperado) nueva_bandera = 'PAGO';

    await conn.execute(
      'UPDATE cuotas SET bandera = ? WHERE id_cuota = ?',
      [nueva_bandera, id_cuota]
    );

    await conn.commit();
    res.json({ mensaje: 'Pago registrado', bandera: nueva_bandera });

  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Error al registrar pago' });
  } finally {
    conn.release();
  }
}

// ─── ADMIN: Agregar comentario a una cuota ────────────────
async function agregarComentario(req, res) {
  const { id_cuota } = req.params;
  const { texto }    = req.body;
  const id_admin     = req.usuario.id;

  if (!texto || texto.trim() === '')
    return res.status(400).json({ error: 'El comentario no puede estar vacío' });

  try {
    await db.execute(
      'INSERT INTO comentarios (id_cuota, id_admin, texto) VALUES (?, ?, ?)',
      [id_cuota, id_admin, texto.trim()]
    );
    res.status(201).json({ mensaje: 'Comentario agregado' });
  } catch (err) {
    res.status(500).json({ error: 'Error al agregar comentario' });
  }
}

// ─── ADMIN: Ver comentarios de una cuota ─────────────────
async function verComentarios(req, res) {
  const { id_cuota } = req.params;
  try {
    const [rows] = await db.execute(
      `SELECT c.id_comentario, c.texto, c.creado_en, a.nombre AS admin
       FROM comentarios c
       JOIN admin a ON c.id_admin = a.id_admin
       WHERE c.id_cuota = ?
       ORDER BY c.creado_en ASC`,
      [id_cuota]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener comentarios' });
  }
}

// ─── ADMIN: Dashboard resumen financiero ─────────────────
async function dashboard(req, res) {
  const { id_quincena } = req.params;
  try {
    const [resumen] = await db.execute(
      `SELECT
         SUM(valor_esperado)                              AS total_esperado,
         SUM(total_pagado)                               AS total_real,
         SUM(valor_esperado) - SUM(total_pagado)         AS diferencia,
         COUNT(*)                                        AS total_cuotas,
         SUM(bandera = 'PAGO')                           AS cuotas_pagadas,
         SUM(bandera = 'NO_PAGO')                        AS cuotas_mora,
         SUM(bandera = 'ABONO')                          AS cuotas_abono,
         SUM(bandera = 'PENDIENTE')                      AS cuotas_pendientes
       FROM vista_tabla_quincena
       WHERE id_quincena = ?`,
      [id_quincena]
    );
    res.json(resumen[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener dashboard' });
  }
}

// ─── DEUDOR: Ver su préstamo con banderas ────────────────
async function miPrestamo(req, res) {
  const id_deudor = req.usuario.id;
  try {
    const [prestamos] = await db.execute(
      `SELECT p.id_prestamo, p.monto_prestado, p.porcentaje_interes,
              p.total_cuotas, p.valor_cuota, p.monto_total,
              p.fecha_inicio, p.fecha_fin_esperada, p.estado,
              c.id_cuota, c.numero_cuota, c.valor_esperado,
              c.fecha_esperada, c.bandera, c.dias_retraso,
              COALESCE(SUM(pg.monto_pagado), 0) AS total_pagado
       FROM prestamos p
       JOIN cuotas c ON c.id_prestamo = p.id_prestamo
       LEFT JOIN pagos pg ON pg.id_cuota = c.id_cuota
       WHERE p.id_deudor = ? AND p.estado = 'ACTIVO'
       GROUP BY p.id_prestamo, c.id_cuota
       ORDER BY c.numero_cuota ASC`,
      [id_deudor]
    );
    res.json(prestamos);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener préstamo' });
  }
}

// ─── PÚBLICO: Ver préstamo por link (sin auth) ───────────
async function prestamoPublico(req, res) {
  const { id_prestamo } = req.params;
  try {
    const [rows] = await db.execute(
      `SELECT p.monto_prestado, p.total_cuotas, p.valor_cuota,
              p.monto_total, p.fecha_inicio, p.fecha_fin_esperada, p.estado,
              d.nombres, d.apellidos,
              c.numero_cuota, c.valor_esperado, c.fecha_esperada,
              c.bandera, COALESCE(SUM(pg.monto_pagado), 0) AS total_pagado
       FROM prestamos p
       JOIN deudores d ON p.id_deudor = d.id_deudor
       JOIN cuotas c   ON c.id_prestamo = p.id_prestamo
       LEFT JOIN pagos pg ON pg.id_cuota = c.id_cuota
       WHERE p.id_prestamo = ?
       GROUP BY c.id_cuota
       ORDER BY c.numero_cuota ASC`,
      [id_prestamo]
    );
    if (rows.length === 0)
      return res.status(404).json({ error: 'Préstamo no encontrado' });

    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener préstamo' });
  }
}

module.exports = {
  tablaQuincena, listarQuincenas, actualizarBandera,
  registrarPago, agregarComentario, verComentarios,
  dashboard, miPrestamo, prestamoPublico
};
