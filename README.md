# BANCONNOVA

## 📖 Descripción del proyecto

BANCONNOVA es una aplicación web **full‑stack** para la gestión de operaciones bancarias.  

- **Backend**: Node.js (Express) con una base de datos MySQL.  
- **Frontend**: HTML, CSS y JavaScript puro (sin frameworks).  
- **Scripts**: utilidades para administración (por ejemplo `crear_admin.js`).

El proyecto permite crear usuarios, administrar préstamos y realizar consultas a la base de datos.

## 🛠️ Tecnologías usadas

- Node.js 20
- Express
- MySQL
- JavaScript (ES2022)
- HTML5 & CSS3
- Git & GitHub

## 📦 Instalación y ejecución

1. **Clonar el repositorio**
   ```bash
   git clone https://github.com/joseperezqu-alt/BANCONNOVA.git
   cd BANCONNOVA
   ```
2. **Instalar dependencias del backend**
   ```bash
   cd backend
   npm install
   ```
3. **Configurar variables de entorno**
   - Copiar el archivo de ejemplo y rellenar los datos de conexión a MySQL:
   ```bash
   cp .env.example .env
   ```
   - Editar `.env` con tus credenciales y la URL de la base de datos.
4. **Iniciar el servidor**
   ```bash
   npm run dev
   ```
   El backend quedará disponible en `http://localhost:3000` (puedes cambiar el puerto en `.env`).
5. **Abrir la interfaz frontend**
   - Desde el directorio `frontend` abre `index.html` en tu navegador o sirve los archivos con cualquier servidor estático, por ejemplo:
   ```bash
   npx serve frontend
   ```

## 📑 Manual de uso

- Ejecuta los scripts de `backend/scripts/` para crear usuarios o realizar tareas administrativas.
- Las rutas de la API están definidas en `backend/routes/` y pueden ser probadas con Postman o cURL.
- Consulta la base de datos con las herramientas que prefieras (MySQL Workbench, DBeaver, etc.).

---

[BANCNNOVA_Manual_Usuario_Instalacion.docx.pdf](https://github.com/user-attachments/files/27819084/BANCNNOVA_Manual_Usuario_Instalacion.docx.pdf)

---

⭐️ **¡Contribuye!** Si deseas mejorar el proyecto, abre un Pull Request.
