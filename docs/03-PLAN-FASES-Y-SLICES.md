# Plan de Fases y Slices — Invitaciones Boda

Cada **slice** es una entrega vertical funcional y verificable antes de pasar al siguiente.

---

## Fase 1 — Boda Civil (25 de enero)

### Slice 0 · Base del Monorepo e Infraestructura Local *(Completado)*
- Workspace `pnpm`, `apps/api` (`Nest.js`), `apps/web` (`React 19 + Vite 6 + Tailwind CSS v4 + Framer Motion`) y `.env.example` para PostgreSQL local.

### Slice 1 · Esquema Prisma y Seed del Evento Civil *(Completado)*
- Base de datos `invitaciones_boda` en PostgreSQL local, migración inicial y seed del evento `boda-civil`.

### Slice 2 · API Pública de Evento y Confirmación RSVP *(Completado)*
- `GET /api/events/:slug` y `POST /api/events/:slug/rsvp` con validación y URL `wa.me` prellenada.

### Slice 3 · Integraciones Asíncronas (Google Sheets + Email) *(Completado)*
- `GoogleSheetsService` (`@googleapis/sheets`) y `MailService` (`nodemailer`) con ejecución no bloqueante tras guardar en PostgreSQL.

### Slice 4 · Landing de Invitación Civil + Sobre Interactivo + Pantalla `wa.me` *(Completado)*
- Sobre interactivo 3D con sello de lacre, ornamentos florales *fine-line*, cuenta regresiva, detalles con descarga `.ics`, formulario RSVP y pantalla final con botón `wa.me`.

---

### Slice 5 · Panel de Gestión Dinámico, Usuarios y Almacenamiento de Fotos *(Nuevo)*

Dividido en dos sub-slices para mantener verificaciones limpias:

#### Slice 5A · Extensión DB, Auth JWT, Storage Versátil y API Admin (`db + api`)
- **Objetivo:** Permitir editar todo el contenido del evento, gestionar usuarios y subir fotos sin tocar código.
- **Entregables:**
  - Migración Prisma agregando `User` (`ADMIN` / `COUPLE`), `EventPhoto` y campos dinámicos en `Event` (`welcomeMessage`, `storyText`, `giftInfo`, `coverImageUrl`, `themePreset`).
  - Seed idempotente para crear usuario `ADMIN` inicial desde variables de entorno.
  - `AuthModule` (login JWT + guards de rol `ADMIN` / `COUPLE`) + CRUD de usuarios (`/api/admin/users`, solo `ADMIN`).
  - `StorageModule` con driver configurable `STORAGE_DRIVER=local | r2` (**por defecto `local` en `./uploads/`** servido estáticamente; compatible con Cloudflare R2 vía `@aws-sdk/client-s3`).
  - Endpoints admin de evento y galería:
    - `GET /api/admin/events` y `PATCH /api/admin/events/:slug`
    - `POST /api/admin/events/:slug/cover` (subir portada)
    - `POST /api/admin/events/:slug/photos` y `DELETE /api/admin/photos/:id` (galería)
    - `GET /api/admin/events/:slug/rsvps` (listado y métricas de confirmados)
  - Actualizar `GET /api/events/:slug` para incluir `photos` y nuevos campos dinámicos.
- **Criterio de verificación:** Migración aplicada, `typecheck`, pruebas unitarias y endpoints protegidos verificados.

#### Slice 5B · Interfaz `/admin` + Galería y Diseño Dinámico en Invitación (`web`)
- **Objetivo:** Construir el panel de administración web y conectar los elementos dinámicos/fotos a la invitación pública.
- **Entregables:**
  - Enrutado con `react-router-dom`: `/` (invitación) y `/admin` (login + panel).
  - Panel `/admin` con pestañas:
    1. **Evento y Diseño:** editar nombres, título, fecha/hora, lugar, mapa, dress code, WhatsApp, Google Sheet ID, textos (`welcomeMessage`, `storyText`, `giftInfo`) y selector de estilo/paleta (`champagne`, `olive`, `blush`, **Opción B `midnight-gold`** y **Opción C `royal-blue`**).
    2. **Fotos:** subir/cambiar foto de portada y gestionar galería de fotos (subir, pie de foto, eliminar).
    3. **Confirmados (RSVP):** resumen de asistentes/cupos y tabla de respuestas.
    4. **Usuarios** (visible para rol `ADMIN`): crear usuarios (ej. cuenta para los novios), activar/desactivar y cambiar contraseñas.
  - Invitación pública (`/`): soporta la vista clara botánica (Opción A), la vista nocturna dorada con fondo estelar animado (Opción B `midnight-gold`) y la vista editorial azul prusia y dorado (Opción C `royal-blue`), previsualizables vía `?theme=`.
- **Criterio de verificación:** Flujo completo probado en local (`pnpm -r typecheck`, `pnpm build` y prueba visual/API de edición + subida de foto).

---

### Slice 6 · Despliegue en VPS con GHCR CI/CD + Coolify
- **Objetivo:** Publicar invitación y panel `/admin` mediante imágenes en GHCR desplegadas en Coolify, con persistencia de fotos en disco por defecto y soporte multi-dominio sin recompilar.
- **Entregables:**
  - `.dockerignore`, `apps/api/Dockerfile`, `apps/api/docker-entrypoint.sh`, `apps/web/Dockerfile` y `apps/web/nginx.conf` (proxy `/api/` y `/uploads/` hacia `api:3001`)
  - `BootstrapService` idempotente en Nest.js (crea `ADMIN` y evento inicial en BD vacía al arrancar)
  - `docker-compose.prod.yml` con volumen persistente `uploads_data:/app/uploads` y `.github/workflows/deploy.yml` (GHCR + webhook Coolify)
  - Guía de configuración en `docs/05-DESPLIEGUE-COOLIFY-GHCR.md`
- **Criterio de verificación:** `typecheck`, `test` y `build` verdes en local/CI; stack listo para publicar en Coolify bajo el dominio del cliente o rutas `/e/:slug`.

---

## Fase 2 — Boda Religiosa (marzo / abril)

### Slice 7 · Invitaciones Personalizadas por Token y Cupos
- Rutas `/i/:token` que muestran el nombre del grupo familiar y validan `maxGuests` desde `GuestGroup`.

### Slice 8 · Generación de Pase QR (Token seguro + Tarjeta PNG/PDF)
- Generación de `qrToken` al confirmar asistencia y descarga inmediata del pase en web.

### Slice 9 · Gestión de Lista Masiva y Mesas en `/admin`
- Extender `/admin` para importar lista de invitados (CSV/Excel), generar links `/i/:token` y asignar `tableNumber`.

### Slice 10 · Check-in en Puerta con Cámara
- Vista `/checkin` protegida por rol/PIN para escanear QR desde el celular con soporte de **ingreso parcial** (`checkedInCount` / `guestCount` + `CheckinLog`).

### Slice 11 (Opcional) · Automatización WhatsApp
- Envío automático del pase QR por WhatsApp al confirmar (`Evolution API` o Meta Cloud API) y recordatorios previos al evento.
