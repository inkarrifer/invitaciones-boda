# Guía de Despliegue — GHCR CI/CD + Coolify (VPS con Postgres compartido)

Esta guía está adaptada a tu configuración actual en **Coolify** (`infra-shared` con PostgreSQL compartido), usando **GHCR**, **dominio temporal `http://`** primero y cambio posterior a **`https://`** sin recompilar imágenes.

---

## 1. Crear la base de datos en tu PostgreSQL compartido (`infra-shared`)

1. En Coolify, entra al proyecto **`infra-shared`** y abre tu servicio **PostgreSQL**.
2. Copia su **Postgres URL (internal)** (tendrá un formato parecido a `postgres://postgres:CLAVE@<host-interno>:5432/postgres`).
3. Abre la terminal del servidor o del contenedor Postgres (en Coolify → tu Postgres → **Terminal**) y crea la base de datos dedicada:
   ```sql
   psql -U postgres -c "CREATE DATABASE invitaciones_boda;"
   ```
4. Tu `DATABASE_URL` final será la URL interna reemplazando el nombre de BD al final por `/invitaciones_boda?schema=public`:
   ```env
   postgresql://postgres:CLAVE@<host-interno>:5432/invitaciones_boda?schema=public
   ```

---

## 2. Crear el recurso en Coolify (`Docker Compose` solo con imágenes GHCR, sin vincular repo)

No necesitas conectar el repositorio Git en Coolify si despliegas desde las imágenes de GHCR:

1. En Coolify → **Projects** → **`+`** → crea el proyecto `invitaciones-boda` (ambiente `production`).
2. Dentro del proyecto → **`+ New`** → en la sección de Docker, elige **Docker Compose (Empty)** *(sin conectar GitHub)*.
3. Pega directamente el contenido de [`docker-compose.prod.yml`](../docker-compose.prod.yml):
   ```yaml
   services:
     api:
       image: ghcr.io/${GHCR_OWNER:-inkarrifer}/invitaciones-boda-api:${IMAGE_TAG:-latest}
       restart: unless-stopped
       environment:
         NODE_ENV: production
         PORT: 3001
         DATABASE_URL: ${DATABASE_URL:?Define DATABASE_URL}
         CORS_ORIGIN: ${CORS_ORIGIN:-*}
         JWT_SECRET: ${JWT_SECRET:?Define JWT_SECRET}
         JWT_EXPIRES_IN: ${JWT_EXPIRES_IN:-7d}
         ADMIN_EMAIL: ${ADMIN_EMAIL:-admin@invitaciones.local}
         ADMIN_PASSWORD: ${ADMIN_PASSWORD:?Define ADMIN_PASSWORD}
         ADMIN_NAME: ${ADMIN_NAME:-Administrador}
         STORAGE_DRIVER: ${STORAGE_DRIVER:-local}
         UPLOAD_DIR: /app/uploads
         PUBLIC_API_URL: ${PUBLIC_API_URL:-}
       volumes:
         - uploads_data:/app/uploads
       expose:
         - "3001"

     web:
       image: ghcr.io/${GHCR_OWNER:-inkarrifer}/invitaciones-boda-web:${IMAGE_TAG:-latest}
       restart: unless-stopped
       depends_on:
         - api
       expose:
         - "80"

   volumes:
     uploads_data:
   ```
4. **Paso muy importante (para conectar con `infra-shared`):**
   - En **Settings / General** del recurso Docker Compose, activa **"Connect To Predefined Network"** (red `coolify`).
   - Esto permite que `api` alcance al Postgres de `infra-shared`, mientras `web` resuelve internamente `http://api:3001` para servir `/api/` y `/uploads/` bajo un único dominio.

---

## 3. Configurar el dominio temporal `http://` (y futuro dominio definitivo)

1. En el mismo recurso Docker Compose, ubica el servicio **`web`** (puerto `80`) y haz clic en **Settings / Domains**.
2. Para probar ahora con un dominio temporal HTTP:
   - Usa el botón **Generate Domain** de Coolify (o escribe `http://boda-civil.TU_IP.sslip.io` — asegúrate de que empiece por **`http://`** y **no** por `https://` mientras sea temporal sin certificado).
   - *Nota:* El panel `/admin` usa JWT en `localStorage` (no cookies `Secure`), así que funciona sin problemas en `http://`.
3. **Más adelante, cuando el cliente compre su dominio definitivo (`boda-cliente.com`):**
   - Apunta el registro `A` del dominio a la IP de tu VPS.
   - Cambia el campo **Domains** de `web` a `https://boda-cliente.com` y haz clic en **Save** + **Deploy**.
   - **No necesitas tocar código ni recompilar imágenes**, porque todas las rutas del frontend (`/api/...`, `/uploads/...`) son relativas al dominio activo.

---

## 4. Variables de Entorno en Coolify

En **Environment Variables** del recurso Docker Compose, agrega:

```env
GHCR_OWNER=inkarrifer
IMAGE_TAG=latest

DATABASE_URL=postgresql://postgres:CLAVE@HOST_INTERNO_INFRA_SHARED:5432/invitaciones_boda?schema=public
CORS_ORIGIN=*

JWT_SECRET=genera-aqui-un-secreto-largo-aleatorio
JWT_EXPIRES_IN=7d

ADMIN_EMAIL=tu-correo@tudominio.com
ADMIN_PASSWORD=una-clave-admin-segura
ADMIN_NAME=Administrador

STORAGE_DRIVER=local
PUBLIC_API_URL=
```

*(Opcionalmente, agrega después las de Google Sheets `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_SHEET_RANGE=A:I` y SMTP `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `NOTIFY_EMAIL_TO`, o cambia `STORAGE_DRIVER=r2` cuando quieras usar Cloudflare R2).*

### Variables previstas para Fase 1.5 (Mesa de Regalos y Mercado Pago)

```env
# Comprobantes privados (no accesibles bajo /uploads público)
PRIVATE_UPLOAD_DIR=/app/private-uploads

# Frontend build-time (en producción ocultar barra de cambio de tema)
VITE_SHOW_THEME_SWITCHER=false

# Mercado Pago Checkout Pro (usar siempre la cuenta de los novios)
MP_ACCESS_TOKEN=
MP_PUBLIC_KEY=
MP_WEBHOOK_SECRET=
MP_SANDBOX=false
PUBLIC_WEB_URL=https://tu-dominio.com

# Pestaña opcional de Google Sheets para abonos de regalos
GOOGLE_GIFTS_SHEET_RANGE=Regalos!A:L
```

> **Checklist operativo previo a producción (Fase 1.5):**
> - Montar volumen persistente también para `/app/private-uploads` (`private_uploads_data`) o usar Cloudflare R2 privado para comprobantes.
> - Configurar **backup diario automático** de PostgreSQL (`invitaciones_boda`) y de los volúmenes de archivos (`uploads_data` y `private_uploads_data`).
> - Definir `VITE_SHOW_THEME_SWITCHER=false` en build de producción para ocultar la barra flotante de cambio de temas a los invitados.
> - Cuando lleguen las credenciales de Mercado Pago: cargar `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `PUBLIC_WEB_URL` (y `MP_SANDBOX=true` durante pruebas), reiniciar `api`, activar **+ Tarjeta** en `/admin → Mesa de Regalos → Métodos de pago` y registrar el webhook `https://tu-dominio.com/api/webhooks/mercadopago` (requiere `https://`).
> - Probar el flujo real de regalos y redirección de Mercado Pago dentro del **navegador interno (WebView) de WhatsApp** en Android e iOS.
> - Validar en la cuenta de Mercado Pago de los novios el plazo de liberación de fondos y comisiones vigentes, y recordar a los invitados la opción de transferencia CCI para montos que superen el límite diario de Yape/Plin.

---

## 5. Persistencia de fotos y Deploy automático (GHCR)

1. **Si el repo en GitHub es privado:** En GitHub → **Packages** (`invitaciones-boda-api` e `invitaciones-boda-web`), verifica que sean accesibles por el servidor (o haz `docker login ghcr.io` una sola vez en el VPS si están en privado).
2. **Persistencia de fotos en el VPS:** `docker-compose.prod.yml` monta el volumen `uploads_data:/app/uploads` en `api`. En Coolify → **Storages** del servicio `api` podrás ver el volumen montado.
3. **Webhook de Coolify en GitHub:**
   - Copia la **Deploy Webhook URL** en Coolify → pestaña **Webhooks**.
   - Agrégala en GitHub → `invitaciones-boda` → **Settings → Secrets and variables → Actions → `COOLIFY_WEBHOOK_URL`** (y `COOLIFY_TOKEN` si tu Coolify usa Bearer token).
4. Haz clic en **Deploy** en Coolify. Al arrancar, `api` aplicará automáticamente las migraciones de Prisma y creará el usuario administrador + evento `boda-civil` en la BD compartida.

---

## 6. Verificación rápida

1. `http://tu-dominio-temporal/health` → debe responder `{"status":"ok",...}`.
2. `http://tu-dominio-temporal/admin` → entra con `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
3. Prueba subir una foto de portada en **Fotos** y abre `http://tu-dominio-temporal/` para verificar que carga desde `/uploads/...`.
