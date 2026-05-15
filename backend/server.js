// server.js
// Punto de entrada del backend BANCNNOVA

require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');
const routes  = require('./routes/index');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── Middlewares ──────────────────────────────────────────
app.use(cors());
app.use(express.json());

// Servir el frontend estático desde la carpeta /frontend
app.use(express.static(path.join(__dirname, '../frontend')));

// ─── API ──────────────────────────────────────────────────
app.use('/api', routes);

// ─── Fallback: cualquier ruta no-API sirve el frontend ───
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
  }
});

// ─── Iniciar servidor ────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 BANCNNOVA corriendo en http://localhost:${PORT}`);
});
