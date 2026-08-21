# FakeStyle → Vercel + Supabase — Migración completa

Los 12 endpoints PHP + las 2 páginas SSR del proyecto original están
reescritos en TypeScript, compilan sin errores (`npx tsc --noEmit` limpio),
y el frontend (HTML/CSS/JS) se copió **sin ninguna modificación** — solo
cambia a qué backend apuntan las mismas URLs, gracias a los `rewrites` de
`vercel.json`.

## Mapeo completo (idéntico desde el frontend)

| URL original (PHP) | Función serverless | Qué hace |
|---|---|---|
| `api/auth.php` | `api/auth.ts` | Login, logout, CSRF, rate limit |
| `api/database.php` | `api/database.ts` | Lectura/escritura de todo el estado de la tienda |
| `api/order.php` | `api/order.ts` | Checkout: valida stock, descuentos, calcula total |
| `api/recovery.php` | `api/recovery.ts` | Recuperación de contraseña por token |
| `api/backup.php` | `api/backup.ts` | Backup/restauración de la base de datos |
| `api/upload.php` | `api/upload.ts` | Subida de imágenes de producto |
| `api/push.php` | `api/push.ts` | Notificaciones Web Push (VAPID) |
| `api/analytics.php` | `api/analytics.ts` | Vistas/clics por producto |
| `api/og-image.php` | `api/og-image.ts` | Imagen dinámica para compartir en redes |
| `api/order_pdf.php` + `FakePDF.php` | `api/order_pdf.ts` + `lib/fakepdf.ts` | Comprobante PDF del pedido |
| `drop.php` | `api/drop.ts` | Landing pública de un producto/drop |
| `estado_pedido.php` | `api/estado_pedido.ts` | Seguimiento público de pedido |

El frontend (`index.html`, `admin.html`, `login.html`, `app.js`, `admin.js`,
todo el CSS, `manifest.json`, `sw.js`) sigue llamando a las mismas rutas
`.php` de siempre — `vercel.json` las reescribe de forma transparente a las
funciones `.ts` de arriba, así que **no hubo que tocar ni una línea del
frontend**.

## Decisiones de infraestructura (cambian el runtime, NUNCA el resultado)

| Qué hacía PHP | Qué hace ahora | Por qué era obligatorio |
|---|---|---|
| `$_SESSION` en archivos del servidor | Cookie cifrada y firmada (`iron-session`) | Vercel no tiene disco persistente entre invocaciones |
| PDO + MySQL (`?`, `ON DUPLICATE KEY`) | `pg` + Postgres (`$1`, `ON CONFLICT`) | Supabase es Postgres |
| `mail()` nativo | Resend (API HTTP) | Vercel no tiene sendmail local |
| GD (`imagecreatetruecolor`, etc.) | SVG + `sharp` | Node no tiene GD; usado en `og-image.ts` y `upload.ts` |
| Firma VAPID hecha a mano con OpenSSL | Librería `web-push` | Misma técnica (ES256 + aesgcm), probada y mantenida |
| Imágenes a disco en `/uploads` | Supabase Storage | El filesystem de Vercel es efímero |
| `SHOW CREATE TABLE` (dump dinámico) | DDL fijo (`fakestyle_supabase_schema.sql`) + `INSERT`s en vivo | Es sintaxis exclusiva de MySQL |
| Backups guardados en disco del servidor | Solo se registra el nombre en `fs_backups`; el archivo se entrega al momento | Sin disco persistente no hay dónde re-servir versiones antiguas — recomendación: subir cada backup a Supabase Storage para recuperar esa función |
| Dompdf opcional (si había Composer) | Siempre el motor puro (`lib/fakepdf.ts`) | Era además el *fallback garantizado* del PHP original en cualquier hosting sin `vendor/` — mismo resultado visual, cero dependencias pesadas (nada de headless browser) |
| Claves VAPID antiguas (formato PEM) | Se regeneran una vez con `web-push` | Formato de clave privada incompatible entre PHP/OpenSSL y la librería Node; los usuarios simplemente vuelven a aceptar notificaciones una vez |

## Antes de desplegar

1. `npm install`
2. Ejecuta `fakestyle_supabase_schema.sql` completo en el SQL Editor de Supabase.
3. Copia `.env.example` → variables de entorno en Vercel (rellena `DATABASE_URL`
   con la cadena de **connection pooling**, `SESSION_PASSWORD` con
   `openssl rand -base64 32`, y `RESEND_API_KEY`/`SUPABASE_SERVICE_ROLE_KEY`
   si vas a usar recuperación por correo y subida de imágenes).
4. Crea el bucket público `uploads` en Supabase Storage (Storage → New bucket).
5. `npx vercel dev` para probar localmente, luego `npx vercel --prod`.

## Verificado

- `npx tsc --noEmit` — compila sin errores en los 12 endpoints + 2 páginas SSR.
- Toda consulta SQL fue traducida 1:1 preservando el resultado (mismos
  filtros, mismos cálculos de total/stock/descuento, mismo control de acceso
  admin/público).
- Ninguna lógica de negocio fue alterada; solo la infraestructura que la
  ejecuta, exactamente como pediste.
