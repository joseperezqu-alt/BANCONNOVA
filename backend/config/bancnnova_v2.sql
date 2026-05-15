-- ============================================================
--  BANCNNOVA - Base de Datos v2
--  Incluye: roles, usuarios (admin), deudores con login,
--  solicitudes de préstamo, préstamos, cuotas, pagos,
--  impuestos, quincenas y comentarios.
-- ============================================================

CREATE DATABASE IF NOT EXISTS bancnnova CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bancnnova;

-- ============================================================
--  TABLA: roles
-- ============================================================
CREATE TABLE roles (
    id_rol      INT          AUTO_INCREMENT PRIMARY KEY,
    nombre_rol  VARCHAR(50)  NOT NULL UNIQUE,
    descripcion VARCHAR(255),
    creado_en   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO roles (nombre_rol, descripcion) VALUES
  ('ADMIN',   'Administrador con acceso total al sistema'),
  ('DEUDOR',  'Deudor con acceso a su portal personal');

-- ============================================================
--  TABLA: admin
--  El admin se crea solo por script, nunca desde la web.
--  La contraseña se almacena hasheada con bcrypt.
--  Para crear el admin ejecuta: node scripts/crear_admin.js
-- ============================================================
CREATE TABLE admin (
    id_admin      INT          AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(60)  NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    nombre        VARCHAR(100) NOT NULL,
    creado_en     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso DATETIME     NULL
) ENGINE=InnoDB;

-- ============================================================
--  TABLA: deudores
--  Registro + login con correo (puede ser Google) y contraseña.
--  Documentos colombianos: CC = Cédula de Ciudadanía,
--  CE = Cédula de Extranjería.
-- ============================================================
CREATE TABLE deudores (
    id_deudor         INT           AUTO_INCREMENT PRIMARY KEY,
    nombres           VARCHAR(100)  NOT NULL,
    apellidos         VARCHAR(100)  NOT NULL,
    tipo_documento    ENUM('CC','CE') NOT NULL,
    numero_documento  VARCHAR(30)   NOT NULL UNIQUE,
    telefono          VARCHAR(20)   NOT NULL,
    direccion         VARCHAR(255)  NOT NULL,
    email             VARCHAR(150)  NOT NULL UNIQUE,   -- Correo Google usado como login
    password_hash     VARCHAR(255)  NOT NULL,
    estado            ENUM('ACTIVO','INACTIVO','BLOQUEADO') NOT NULL DEFAULT 'ACTIVO',
    creado_en         TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    ultimo_acceso     DATETIME      NULL
) ENGINE=InnoDB;

-- ============================================================
--  TABLA: quincenas
-- ============================================================
CREATE TABLE quincenas (
    id_quincena  INT          AUTO_INCREMENT PRIMARY KEY,
    nombre       VARCHAR(60)  NOT NULL,
    fecha_inicio DATE         NOT NULL,
    fecha_fin    DATE         NOT NULL,
    estado       ENUM('ABIERTA','CERRADA') NOT NULL DEFAULT 'ABIERTA',
    creado_en    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
--  TABLA: solicitudes_prestamo
--  El deudor crea la solicitud, el admin la aprueba o rechaza.
--  Al aprobar se genera automáticamente el préstamo y las cuotas.
-- ============================================================
CREATE TABLE solicitudes_prestamo (
    id_solicitud      INT             AUTO_INCREMENT PRIMARY KEY,
    id_deudor         INT             NOT NULL,
    monto_solicitado  DECIMAL(14,2)   NOT NULL,
    num_cuotas        INT             NOT NULL,
    estado            ENUM('PENDIENTE','APROBADA','RECHAZADA') NOT NULL DEFAULT 'PENDIENTE',
    fecha_solicitud   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_respuesta   DATETIME        NULL,       -- Cuándo el admin respondió
    aprobado_por      INT             NULL,       -- id_admin que aprobó
    CONSTRAINT fk_solicitud_deudor
        FOREIGN KEY (id_deudor) REFERENCES deudores(id_deudor)
        ON UPDATE CASCADE,
    CONSTRAINT fk_solicitud_admin
        FOREIGN KEY (aprobado_por) REFERENCES admin(id_admin)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLA: prestamos
-- ============================================================
CREATE TABLE prestamos (
    id_prestamo        INT             AUTO_INCREMENT PRIMARY KEY,
    id_deudor          INT             NOT NULL,
    id_solicitud       INT             NOT NULL,
    monto_prestado     DECIMAL(14,2)   NOT NULL,
    porcentaje_interes DECIMAL(6,4)    NOT NULL,   -- Ej: 0.05 = 5%
    total_cuotas       INT             NOT NULL,
    valor_cuota        DECIMAL(14,2)   NOT NULL,
    monto_total        DECIMAL(14,2)   NOT NULL,   -- monto + interés total
    fecha_inicio       DATE            NOT NULL,
    fecha_fin_esperada DATE            NOT NULL,
    estado             ENUM('ACTIVO','FINALIZADO','CASTIGADO') NOT NULL DEFAULT 'ACTIVO',
    notas              TEXT,
    creado_en          TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_prestamo_deudor
        FOREIGN KEY (id_deudor) REFERENCES deudores(id_deudor)
        ON UPDATE CASCADE,
    CONSTRAINT fk_prestamo_solicitud
        FOREIGN KEY (id_solicitud) REFERENCES solicitudes_prestamo(id_solicitud)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLA: cuotas
-- ============================================================
CREATE TABLE cuotas (
    id_cuota       INT             AUTO_INCREMENT PRIMARY KEY,
    id_prestamo    INT             NOT NULL,
    id_quincena    INT             NOT NULL,
    numero_cuota   INT             NOT NULL,
    valor_esperado DECIMAL(14,2)   NOT NULL,
    fecha_esperada DATE            NOT NULL,
    bandera        ENUM('PENDIENTE','PAGO','NO_PAGO','ABONO','IMPUESTO')
                                   NOT NULL DEFAULT 'PENDIENTE',
    dias_retraso   INT             NOT NULL DEFAULT 0,
    creado_en      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_cuota_prestamo
        FOREIGN KEY (id_prestamo) REFERENCES prestamos(id_prestamo)
        ON UPDATE CASCADE,
    CONSTRAINT fk_cuota_quincena
        FOREIGN KEY (id_quincena) REFERENCES quincenas(id_quincena)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLA: pagos
-- ============================================================
CREATE TABLE pagos (
    id_pago        INT             AUTO_INCREMENT PRIMARY KEY,
    id_cuota       INT             NOT NULL,
    monto_pagado   DECIMAL(14,2)   NOT NULL,
    fecha_pago     DATE            NOT NULL,
    metodo_pago    ENUM('EFECTIVO','TRANSFERENCIA','OTRO') NOT NULL DEFAULT 'EFECTIVO',
    registrado_por INT             NOT NULL,   -- id_admin
    notas          TEXT,
    creado_en      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pago_cuota
        FOREIGN KEY (id_cuota) REFERENCES cuotas(id_cuota)
        ON UPDATE CASCADE,
    CONSTRAINT fk_pago_admin
        FOREIGN KEY (registrado_por) REFERENCES admin(id_admin)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLA: impuestos
-- ============================================================
CREATE TABLE impuestos (
    id_impuesto    INT             AUTO_INCREMENT PRIMARY KEY,
    id_cuota       INT             NOT NULL,
    concepto       VARCHAR(150)    NOT NULL,
    monto          DECIMAL(14,2)   NOT NULL,
    fecha_aplicado DATE            NOT NULL,
    aplicado_por   INT             NOT NULL,   -- id_admin
    notas          TEXT,
    creado_en      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_impuesto_cuota
        FOREIGN KEY (id_cuota) REFERENCES cuotas(id_cuota)
        ON UPDATE CASCADE,
    CONSTRAINT fk_impuesto_admin
        FOREIGN KEY (aplicado_por) REFERENCES admin(id_admin)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  TABLA: comentarios
--  El admin puede dejar comentarios en cualquier cuota.
-- ============================================================
CREATE TABLE comentarios (
    id_comentario INT          AUTO_INCREMENT PRIMARY KEY,
    id_cuota      INT          NOT NULL,
    id_admin      INT          NOT NULL,
    texto         TEXT         NOT NULL,
    creado_en     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_comentario_cuota
        FOREIGN KEY (id_cuota) REFERENCES cuotas(id_cuota)
        ON UPDATE CASCADE,
    CONSTRAINT fk_comentario_admin
        FOREIGN KEY (id_admin) REFERENCES admin(id_admin)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
--  VISTA: resumen por quincena (para la tabla del admin)
-- ============================================================
CREATE VIEW vista_tabla_quincena AS
SELECT
    q.id_quincena,
    q.nombre                                      AS quincena,
    d.id_deudor,
    CONCAT(d.nombres, ' ', d.apellidos)           AS deudor,
    p.id_prestamo,
    c.id_cuota,
    CONCAT(c.numero_cuota,' / ',p.total_cuotas)   AS cuota_numero,
    c.fecha_esperada,
    c.valor_esperado,
    c.bandera,
    c.dias_retraso,
    COALESCE(SUM(pg.monto_pagado), 0)             AS total_pagado,
    COALESCE(SUM(im.monto), 0)                    AS total_impuesto
FROM cuotas c
JOIN prestamos  p  ON c.id_prestamo = p.id_prestamo
JOIN deudores   d  ON p.id_deudor   = d.id_deudor
JOIN quincenas  q  ON c.id_quincena = q.id_quincena
LEFT JOIN pagos pg ON pg.id_cuota   = c.id_cuota
LEFT JOIN impuestos im ON im.id_cuota = c.id_cuota
GROUP BY
    q.id_quincena, d.id_deudor, p.id_prestamo,
    c.id_cuota, c.numero_cuota, p.total_cuotas,
    c.fecha_esperada, c.valor_esperado, c.bandera, c.dias_retraso;
