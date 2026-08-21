-- ════════════════════════════════════════════════════════════════════════
-- FakeStyle — Script de migración de esquema MySQL → Supabase PostgreSQL
-- Generado por ingeniería inversa del código en /api/*.php (no existía
-- ningún archivo .sql de origen en el proyecto).
--
-- Ejecutar completo en: Supabase Dashboard → SQL Editor
--
-- IMPORTANTE SOBRE RLS:
-- El backend seguirá conectándose con una credencial de servidor
-- (conexión directa a Postgres o SUPABASE_SERVICE_ROLE_KEY), que
-- ignora Row Level Security. Aun así se habilita RLS SIN policies en
-- todas las tablas para que, si alguna vez se expone accidentalmente
-- la API REST automática de Supabase con la clave pública (anon),
-- nadie pueda leer/escribir datos directamente. Esto no cambia el
-- comportamiento visible de la aplicación: hoy nadie fuera del backend
-- PHP puede tocar estas tablas, y con RLS sin policies seguirá siendo así.
-- ════════════════════════════════════════════════════════════════════════

BEGIN;

-- ────────────────────────────────────────────────────────────────────────
-- fs_system — configuración clave/valor (config general + claves VAPID)
-- Origen: api/config.php (getSystemConfig/saveSystemConfig), api/push.php
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_system (
    id           SERIAL PRIMARY KEY,
    config_key   VARCHAR(100) NOT NULL,
    config_value TEXT,
    CONSTRAINT fs_system_config_key_key UNIQUE (config_key)
);
-- Nota: "config_value" guarda JSON serializado como texto (igual que en
-- MySQL); la app hace json_encode/json_decode en PHP, no en la BD.

-- ────────────────────────────────────────────────────────────────────────
-- fs_categories
-- Origen: api/database.php ("SELECT name, status FROM fs_categories")
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_categories (
    id     SERIAL PRIMARY KEY,
    name   VARCHAR(150) NOT NULL,
    status VARCHAR(20)  NOT NULL DEFAULT 'Activa'
);

-- ────────────────────────────────────────────────────────────────────────
-- fs_products
-- Origen: api/database.php (INSERT ... ON DUPLICATE KEY UPDATE), api/order.php
-- id: BIGINT porque se genera en el cliente con Date.now() (13 dígitos)
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_products (
    id          BIGINT PRIMARY KEY,
    name        VARCHAR(255) NOT NULL DEFAULT '',
    category    VARCHAR(150) NOT NULL DEFAULT '',
    price       NUMERIC(10,2) NOT NULL DEFAULT 0,
    stock       INTEGER NOT NULL DEFAULT 0,
    is_limited  BOOLEAN NOT NULL DEFAULT FALSE,
    start_date  DATE,
    end_date    DATE,
    status      VARCHAR(20) NOT NULL DEFAULT 'Activo',
    description TEXT,
    img         TEXT,
    sizes       TEXT,   -- JSON array serializado, ej. '["S","M","L"]'
    colors      TEXT,   -- JSON array serializado
    material    VARCHAR(255),
    gramaje     VARCHAR(100),
    acabado     VARCHAR(255),
    origen      VARCHAR(255),
    cuidado     TEXT,
    spec_notas  TEXT,
    created_at  BIGINT NOT NULL   -- timestamp epoch ms, igual que en el original
);
CREATE INDEX IF NOT EXISTS idx_fs_products_created_at ON fs_products (created_at DESC);

-- ────────────────────────────────────────────────────────────────────────
-- fs_sliders
-- Origen: api/database.php (DELETE + INSERT tag,title,descr,img,style,sort_order)
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_sliders (
    id         SERIAL PRIMARY KEY,
    tag        VARCHAR(100),
    title      VARCHAR(255),
    descr      TEXT,
    img        TEXT,
    style      TEXT,     -- JSON serializado (incluye showTag/showTitle/showDesc/showCta)
    sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_fs_sliders_sort_order ON fs_sliders (sort_order);

-- ────────────────────────────────────────────────────────────────────────
-- fs_discount_codes
-- Origen: api/database.php, api/order.php
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_discount_codes (
    id          SERIAL PRIMARY KEY,
    code        VARCHAR(100) NOT NULL DEFAULT '',
    percentage  INTEGER NOT NULL DEFAULT 0,
    expires_at  TIMESTAMP,
    max_uses    INTEGER NOT NULL DEFAULT 0,
    used_count  INTEGER NOT NULL DEFAULT 0,
    campaign    VARCHAR(255),
    active      BOOLEAN NOT NULL DEFAULT FALSE
);
-- La app compara con UPPER(code); un índice funcional ayuda al rendimiento
-- sin cambiar el resultado de la consulta original:
CREATE INDEX IF NOT EXISTS idx_fs_discount_codes_upper_code ON fs_discount_codes (UPPER(code));

-- ────────────────────────────────────────────────────────────────────────
-- fs_orders
-- Origen: api/order.php (INSERT), api/database.php (_mapOrder / UPDATE status)
-- id: BIGINT — se genera en PHP con hexdec(substr(bin2hex(random_bytes(4)),0,7))
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_orders (
    id              BIGINT PRIMARY KEY,
    customer        VARCHAR(255) NOT NULL DEFAULT '',
    phone           VARCHAR(50)  NOT NULL DEFAULT '',
    address         TEXT,
    notes           TEXT,
    product_id      BIGINT,           -- referencia lógica a fs_products.id (puede ser NULL si hay itemsArray)
    items           TEXT,
    items_array     TEXT,             -- JSON serializado del carrito completo
    size            VARCHAR(50),
    color           VARCHAR(100),
    quantity        INTEGER NOT NULL DEFAULT 1,
    order_date      DATE NOT NULL DEFAULT CURRENT_DATE,
    status          VARCHAR(30) NOT NULL DEFAULT 'Pendiente',
    total           NUMERIC(10,2) NOT NULL DEFAULT 0,
    shipping_cost   NUMERIC(10,2) NOT NULL DEFAULT 0,
    shipping_zone   VARCHAR(150),
    discount_code   VARCHAR(100),
    discount_pct    INTEGER NOT NULL DEFAULT 0,
    discount_saved  NUMERIC(10,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_fs_orders_order_date ON fs_orders (order_date DESC, id DESC);
-- FK opcional (no estaba forzada en el MySQL original vía FOREIGN KEY
-- explícita — se deja como referencia lógica de solo lectura, ON DELETE
-- SET NULL, para no romper un pedido si el producto se elimina, igual
-- que el comportamiento actual):
ALTER TABLE fs_orders
    ADD CONSTRAINT fk_fs_orders_product
    FOREIGN KEY (product_id) REFERENCES fs_products(id)
    ON DELETE SET NULL;

-- ────────────────────────────────────────────────────────────────────────
-- fs_seasons
-- Origen: api/database.php ("SELECT name, data FROM fs_seasons")
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_seasons (
    id   SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL DEFAULT 'Season',
    data TEXT   -- JSON serializado del objeto temporada completo
);

-- ────────────────────────────────────────────────────────────────────────
-- fs_backups
-- Origen: api/backup.php
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_backups (
    id         SERIAL PRIMARY KEY,
    filename   VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ────────────────────────────────────────────────────────────────────────
-- fs_push_subscriptions
-- Origen: api/push.php
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_push_subscriptions (
    id       SERIAL PRIMARY KEY,
    endpoint TEXT NOT NULL,
    p256dh   TEXT,
    auth     TEXT,
    CONSTRAINT fs_push_subscriptions_endpoint_key UNIQUE (endpoint)
);
-- Nota: en el PHP original no había UNIQUE a nivel de BD (la app comprobaba
-- duplicados manualmente con un SELECT previo); se añade aquí como
-- salvaguarda de integridad, sin alterar ningún resultado visible, ya que
-- la app nunca intentaba insertar dos veces el mismo endpoint.

-- ────────────────────────────────────────────────────────────────────────
-- fs_users
-- Origen: api/auth.php, api/recovery.php
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_users (
    id            SERIAL PRIMARY KEY,
    username      VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role          VARCHAR(50)  NOT NULL DEFAULT 'propietario',
    email         VARCHAR(255),
    CONSTRAINT fs_users_username_key UNIQUE (username)
);

-- ────────────────────────────────────────────────────────────────────────
-- fs_login_attempts
-- Origen: api/auth.php (rate limiting de login, ON DUPLICATE KEY UPDATE por ip)
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_login_attempts (
    ip        VARCHAR(45) PRIMARY KEY,   -- soporta IPv4 e IPv6
    attempts  INTEGER NOT NULL DEFAULT 1,
    last_try  BIGINT  NOT NULL           -- timestamp epoch (segundos), igual que time() en PHP
);

-- ────────────────────────────────────────────────────────────────────────
-- fs_recovery_tokens
-- Origen: api/recovery.php
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_recovery_tokens (
    id       SERIAL PRIMARY KEY,
    username VARCHAR(100) NOT NULL,
    token    VARCHAR(64)  NOT NULL,
    expires  BIGINT NOT NULL,   -- timestamp epoch (segundos)
    ip       VARCHAR(45)
);
CREATE INDEX IF NOT EXISTS idx_fs_recovery_tokens_username ON fs_recovery_tokens (username);
CREATE INDEX IF NOT EXISTS idx_fs_recovery_tokens_token    ON fs_recovery_tokens (token);

-- ────────────────────────────────────────────────────────────────────────
-- fs_analytics
-- Origen: api/analytics.php (ON DUPLICATE KEY UPDATE por product_id+event_type+event_date)
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_analytics (
    id          SERIAL PRIMARY KEY,
    product_id  BIGINT NOT NULL DEFAULT 0,   -- 0 = evento global (pageview)
    event_type  VARCHAR(20) NOT NULL,        -- 'view' | 'click' | 'pageview'
    event_date  DATE NOT NULL,
    count       INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT fs_analytics_unique_key UNIQUE (product_id, event_type, event_date)
);
CREATE INDEX IF NOT EXISTS idx_fs_analytics_event_date ON fs_analytics (event_date);

-- ════════════════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY — habilitada, sin policies (deny-all por defecto).
-- El backend debe conectarse con la cadena de conexión directa a Postgres
-- (rol postgres) o con SUPABASE_SERVICE_ROLE_KEY, ambos con bypass de RLS.
-- ════════════════════════════════════════════════════════════════════════
-- ────────────────────────────────────────────────────────────────────────
-- fs_admin_access_log — registro de accesos al panel de administración
-- Cada fila representa un login exitoso al panel admin.
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_admin_access_log (
    id         SERIAL PRIMARY KEY,
    username   VARCHAR(100) NOT NULL,
    ip         VARCHAR(45)  NOT NULL,
    user_agent TEXT,
    logged_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fs_admin_access_log_logged_at ON fs_admin_access_log (logged_at DESC);

ALTER TABLE fs_system              ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_categories          ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_products            ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_sliders             ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_discount_codes      ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_orders              ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_seasons             ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_backups             ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_push_subscriptions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_users               ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_login_attempts      ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_recovery_tokens     ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_analytics           ENABLE ROW LEVEL SECURITY;
ALTER TABLE fs_admin_access_log    ENABLE ROW LEVEL SECURITY;

-- ────────────────────────────────────────────────────────────────────────
-- fs_performance_metrics — métricas de rendimiento del lado cliente
-- Enviadas por los navegadores via Performance API (Navigation Timing).
-- ────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fs_performance_metrics (
    id           SERIAL PRIMARY KEY,
    page_url     VARCHAR(500) NOT NULL DEFAULT '',
    load_time_ms INTEGER NOT NULL DEFAULT 0,
    dom_time_ms  INTEGER NOT NULL DEFAULT 0,
    first_paint_ms INTEGER NOT NULL DEFAULT 0,
    ttfb_ms      INTEGER NOT NULL DEFAULT 0,
    reported_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fs_performance_metrics_reported_at ON fs_performance_metrics (reported_at DESC);

ALTER TABLE fs_performance_metrics ENABLE ROW LEVEL SECURITY;

COMMIT;

-- ════════════════════════════════════════════════════════════════════════
-- SEED OPCIONAL — usuario propietario inicial
-- El PHP original detecta password_hash = 'CREAR_HASH' en el primer login
-- y genera el bcrypt de 'fakestyle2026' automáticamente. Para reproducir
-- ese mismo flujo de "primer arranque" en Supabase, inserta la fila con
-- ese mismo valor centinela (ajusta username/email a los reales):
--
-- INSERT INTO fs_users (username, password_hash, role, email)
-- VALUES ('admin', 'CREAR_HASH', 'propietario', 'fakestyle2026@outlook.com')
-- ON CONFLICT (username) DO NOTHING;
-- ════════════════════════════════════════════════════════════════════════
