# Guía de Despliegue — GHCR CI/CD + Coolify (VPS)

Esta guía cubre el despliegue de `invitaciones-boda` usando **GitHub Container Registry (GHCR)** y **Coolify** en tu VPS, con **persistencia de fotos en disco por defecto (`STORAGE_DRIVER=local`)**, soporte conmutable a **Cloudflare R2**, y **multi-dominio sin recompilar imágenes**.

---

## 1. Cómo funciona la arquitectura en producción

- **Un solo stack (`docker-compose.prod.yml`):**
  - `postgres` (`postgres:16-alpine`): base de datos con volumen `postgres_data`.
  - `api` (`invitaciones-boda-api`): corre `prisma migrate deploy` al iniciar, crea automáticamente el primer usuario `ADMIN` y el evento `boda-civil` si la BD está vacía (`BootstrapService`), y guarda fotos en `/app/uploads` (volumen `uploads_data`).
  - `web` (`invitaciones-boda-web`): Nginx sirve la SPA de React y hace proxy interno de `/api/`, `/uploads/` y `/health` hacia `api:3001`.
- **Ventaja multi-dominio:** Como `web` usa rutas relativas (`/api/...`, `/uploads/...`), la **misma imagen Docker** funciona en cualquier dominio que compre el cliente (o en subdominios/rutas `/e/:slug` para futuros clientes) sin tener que recompilar el frontend.

---

## 2. Paso 1 — Subir el repositorio a GitHub y generar imágenes en GHCR

1. Crea un repositorio en GitHub (ej. `invitaciones-boda`) y haz push de la rama `main`.
2. GitHub Actions ejecutará `.github/workflows/deploy.yml`:
   - Corre `prisma:generate`, `typecheck`, `test` y `build`.
   - Publica las imágenes en `ghcr.io/<tu-usuario-github>/invitaciones-boda-api:latest` y `ghcr.io/<tu-usuario-github>/invitaciones-boda-web:latest`.
3. **Importante (visibilidad de paquetes GHCR):**
   - Si el repo es privado, en GitHub → **Packages** (o perfil → Packages), verifica si las dos imágenes son públicas o, si las dejas privadas, crea un Personal Access Token (`read:packages`) para hacer `docker login ghcr.io` en tu VPS/Coolify.

---

## 3. Paso 2 — Crear el recurso en Coolify

1. En Coolify, entra a tu **Project** → **+ New Resource** → **Docker Compose** (conectado a tu repositorio de GitHub).
2. En **Docker Compose Location**, apunta a:
   ```text
   /docker-compose.prod.yml
   ```
3. En la configuración del servicio **`web`**, asigna el **dominio del cliente** (ej. `https://boda-cliente.com`) apuntando al puerto `80`.
   - Asegúrate de que en el DNS del dominio (Cloudflare, Namecheap, etc.) exista el registro `A` apuntando a la IP de tu VPS.
   - Si el dominio del cliente aún no está comprado, puedes usar temporalmente el subdominio `sslip.io` que genera Coolify para probar.

---

## 4. Paso 3 — Variables de Entorno en Coolify

En la pestaña **Environment Variables** del recurso en Coolify, define al menos:

```env
GHCR_OWNER=tu-usuario-github-en-minusculas
IMAGE_TAG=latest

POSTGRES_USER=postgres
POSTGRES_PASSWORD=una-clave-postgres-muy-segura
POSTGRES_DB=invitaciones_boda

JWT_SECRET=un-secreto-largo-aleatorio-de-32-caracteres
JWT_EXPIRES_IN=7d

ADMIN_EMAIL=tu-correo@tudominio.com
ADMIN_PASSWORD=una-clave-admin-segura
ADMIN_NAME=Administrador

STORAGE_DRIVER=local
PUBLIC_API_URL=
CORS_ORIGIN=*
```

### Variables opcionales (cuando las tengas listas)
- **Google Sheets (espejo de confirmaciones):**
  - `GOOGLE_SERVICE_ACCOUNT_EMAIL`
  - `GOOGLE_PRIVATE_KEY`
  - `GOOGLE_SHEET_RANGE=A:I`
- **Notificaciones Email SMTP:**
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `NOTIFY_EMAIL_TO`
- **Si algún día migras fotos a Cloudflare R2:**
  - Cambia `STORAGE_DRIVER=r2` y completa `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL`.

---

## 5. Paso 4 — Persistencia de Fotos y Despliegue Automático (Webhook)

1. **Volumen de fotos (`uploads_data`):**
   - `docker-compose.prod.yml` ya declara el volumen nombrado `uploads_data:/app/uploads`.
   - Las fotos subidas desde `/admin` sobrevivirán a reinicios y actualizaciones de imagen del contenedor `api`.
2. **Webhook para Deploy Automático desde GitHub Actions:**
   - En Coolify → tu recurso → pestaña **Webhooks**, copia la **Deploy Webhook URL** (y tu API token de Coolify si tu versión lo requiere).
   - En GitHub → tu repo → **Settings → Secrets and variables → Actions**, agrega:
     - `COOLIFY_WEBHOOK_URL`: la URL del webhook de Coolify.
     - `COOLIFY_TOKEN` *(opcional, solo si tu webhook de Coolify exige Bearer token)*.
   - A partir de ese momento, cada `git push` a `main` compila, sube a GHCR y despliega automáticamente en tu VPS.

---

## 6. Paso 5 — Verificación Post-Despliegue

1. Abre `https://tu-dominio.com/health` → debe responder `{"status":"ok",...}`.
2. Entra a `https://tu-dominio.com/admin` con `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
3. En **Evento y Diseño**, completa los datos reales de los novios, WhatsApp (`51...`), Google Sheet ID y elige Opción A, B o C.
4. En **Fotos**, sube una imagen de prueba y verifica que cargue en `https://tu-dominio.com/` (incluso tras reiniciar el contenedor `api`, la foto debe seguir visible).
5. En **Usuarios**, crea una cuenta con rol `COUPLE` si los novios también editarán datos o verán confirmados.
