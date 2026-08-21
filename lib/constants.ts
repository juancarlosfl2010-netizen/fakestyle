export const ORDER_STATUSES = ['Pendiente', 'Preparando', 'Enviado', 'Entregado', 'Cancelado'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ORDER_STATUS_STEPS = ['Pendiente', 'Preparando', 'Enviado', 'Entregado'] as const;
export const DEFAULT_ORDER_STATUS = 'Pendiente';

export const ROLE_OWNER = 'propietario';

export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_WINDOW_SEC = 900;
export const ORDER_MAX_PER_HOUR = 15;
export const ORDER_WINDOW_MS = 3600_000;
export const RECOVERY_MAX_PER_30MIN = 5;
export const RECOVERY_WINDOW_SEC = 1800;
export const RECOVERY_MAX_ACTIVE_TOKENS = 3;
export const RECOVERY_TOKEN_TTL = 3600;
export const ANALYTICS_CLEANUP_DAYS = 90;
export const UPLOAD_MAX_FILE_SIZE = 15 * 1024 * 1024;
export const SHIPPING_MAX_COST = 10.0;
export const ACCESS_LOG_MAX_LIMIT = 200;
export const CSRF_TOKEN_BYTES = 32;
export const PASSWORD_MIN_LENGTH = 8;
export const ACCESS_LOG_DEFAULT_LIMIT = 50;

export const SESSION_COOKIE_NAME = 'fs_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export const DEFAULT_OWNER_EMAIL = 'fakestyle2026@outlook.com';
export const DEFAULT_SITE_NAME = 'FakeStyle Admin';
export const DEFAULT_SHIPPING_MSG = 'Los envíos con pago contra entrega dependen de la ubicación y se realizan en un plazo máximo de 4 a 5 días.';

export const SUPABASE_STORAGE_BUCKET = 'uploads';
export const IMAGE_ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml', 'image/avif'];
export const IMAGE_EXT_MAP: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
};
export const WEBP_QUALITY = 82;
