// js/app.js
// Funciones globales compartidas por todas las páginas

const API = '/api';

// ─── Token helpers ────────────────────────────────────────
function guardarSesion(token, rol, nombre) {
  localStorage.setItem('token', token);
  localStorage.setItem('rol', rol);
  localStorage.setItem('nombre', nombre);
}

function obtenerToken()  { return localStorage.getItem('token'); }
function obtenerRol()    { return localStorage.getItem('rol'); }
function obtenerNombre() { return localStorage.getItem('nombre'); }

function cerrarSesion() {
  localStorage.clear();
  window.location.href = '/index.html';
}

// ─── Fetch con auth ───────────────────────────────────────
async function apiFetch(endpoint, opciones = {}) {
  const token = obtenerToken();
  const headers = { 'Content-Type': 'application/json', ...opciones.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(API + endpoint, { ...opciones, headers });
  const data = await res.json();

  if (!res.ok) throw new Error(data.error || 'Error en la solicitud');
  return data;
}

// ─── Mostrar mensaje toast ────────────────────────────────
function mostrarToast(mensaje, tipo = 'exito') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = mensaje;
  toast.className = `toast toast-${tipo} visible`;
  setTimeout(() => toast.classList.remove('visible'), 3500);
}

// ─── Formatear moneda colombiana ─────────────────────────
function formatCOP(valor) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency', currency: 'COP', minimumFractionDigits: 0
  }).format(valor);
}

// ─── Formatear fecha legible ─────────────────────────────
function formatFecha(fechaStr) {
  return new Date(fechaStr).toLocaleDateString('es-CO', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

// ─── Color y texto por bandera ───────────────────────────
const BANDERAS = {
  PENDIENTE: { texto: 'Pendiente', clase: 'badge-pendiente' },
  PAGO:      { texto: 'Pago',      clase: 'badge-pago'      },
  NO_PAGO:   { texto: 'No pagó',   clase: 'badge-no-pago'   },
  ABONO:     { texto: 'Abono',     clase: 'badge-abono'     },
  IMPUESTO:  { texto: 'Impuesto',  clase: 'badge-impuesto'  },
};

function badgeHtml(bandera) {
  const b = BANDERAS[bandera] || BANDERAS.PENDIENTE;
  return `<span class="badge ${b.clase}">${b.texto}</span>`;
}
