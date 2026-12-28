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

## Fase 1.5 — Familia, Testigos y Mesa de Regalos *(Transversal Civil y Religiosa)*

### Slice 6A · Familia, Testigos, Padrinos y Selector Multi-evento (`db + api + web`)
- **Objetivo:** Incorporar padres de los novios, testigos y padrinos editables desde `/admin` y habilitar gestión multi-evento (`boda-civil` y futura `boda-religiosa`).
- **Entregables:**
  - Migración Prisma agregando `HonoreeRole` y `EventHonoree`.
  - Carga inicial idempotente de los 6 nombres reales (sin sobrescribir ediciones posteriores):
    - Padres de la novia: `Yeni Maldonado`, `Francisco Chipana`
    - Padres del novio: `Zarita Madilene Melo`, `Cesar Javier Mejía`
    - Testigos: `Noelia Pérez`, `Elice Fernández`
  - Endpoints actualizados (`GET /api/events/:slug`, `GET/PATCH /api/admin/events/:slug`) con sincronización transaccional de `honorees`.
  - Selector de evento en `/admin` (reemplaza `DEFAULT_SLUG = 'boda-civil'` fijo) y editor de homenajeados (agregar, editar, reordenar, etiqueta opcional para padrinos) en `EventSettingsTab.tsx`.
  - Componente compartido `<FamilySection variant="light | midnight | royal" />` integrado en las 3 vistas (Opciones A, B y C).
- **Criterio de verificación:** Migración aplicada en local, `typecheck`, tests, build y prueba visual en las 3 plantillas + `/admin`.

### Slice 6B · Mesa de Regalos, Comprobantes Privados y Pagos Manuales (`db + api + web`)
- **Objetivo:** Permitir administrar la lista de regalos y recibir abonos por **Yape, Plin y Transferencia** con validación manual en `/admin`.
- **Entregables:**
  - Migración Prisma agregando `GiftRegistry`, `GiftItem`, `GiftPaymentMethod`, `GiftContribution` y sus enums, más `Event.giftRegistryId` (1 mesa compartida por defecto con filtro `visibleIn`: `ALL | CIVIL | RELIGIOUS`).
  - `StorageService` extendido con almacenamiento privado (`PRIVATE_UPLOAD_DIR` / prefijo privado en R2) para comprobantes de pago, accesibles únicamente vía `GET /api/admin/gifts/contributions/:id/receipt` protegido con JWT.
  - Rate limiting (`@nestjs/throttler`) en endpoints públicos de abonos/subida de comprobantes.
  - Reglas de negocio en servidor: montos en `Decimal(10,2)`, aportes parciales configurables (`allowPartial`, `minContribution`, `allowOverfund`), *Lluvia de sobres* (`isFreeAmount`), reserva temporal anti-doble compra (`reservationTtlHours`) para regalos únicos y progreso público calculado solo sobre `APPROVED`.
  - Componente `<GiftRegistrySection variant="light | midnight | royal" />` en las 3 vistas: filtros por categoría, datos bancarios ocultos hasta abrir el modal, **copiar número/CCI en 1 toque**, **botón Descargar QR**, soporte de cuenta `USD`, subida opcional de comprobante/nº de operación y botón `wa.me` prellenado.
  - Pestaña **Mesa de Regalos** en `/admin` con 3 sub-vistas: **Regalos**, **Métodos de pago** (incluye interruptor de pausa/cierre) y **Abonos y comprobantes** (KPIs por método/evento, vista segura de voucher y **Aprobar / Rechazar** con auditoría `reviewedById`/`reviewedAt`/`reviewNotes`).
- **Criterio de verificación:** Flujo end-to-end en local (alta de regalo/QR, abono manual móvil, comprobante bloqueado sin JWT, aprobación en `/admin`, actualización de barra de progreso y bloqueo temporal en regalo único).

### Slice 6C · Pasarela de Pagos con Tarjeta — Mercado Pago Checkout Pro (`api + web`)
- **Objetivo:** Habilitar pagos automáticos con tarjeta delegando la captura a Mercado Pago Checkout Pro detrás de `PaymentGatewayService` (preparado para futura opción **Checkout Bricks**).
- **Entregables:**
  - Interfaz `PaymentGatewayService` (`createCheckout`, `handleWebhook`, `getPaymentStatus`) + `MercadoPagoProProvider` (credenciales en `.env` del servidor, cuenta oficial de los novios).
  - `POST /api/events/:slug/gifts/:giftId/checkout` (valida monto en servidor, crea `GiftContribution` en `INITIATED`, devuelve `init_point`).
  - `POST /api/webhooks/mercadopago` con verificación de firma HMAC, consulta de estado real a MP e idempotencia (`gatewayPaymentId @unique` en transacción Prisma).
  - Estados claros en frontend (`APPROVED`, `PENDING_VERIFICATION` / `in_process`, `REJECTED` / `CANCELLED`) y navegación directa compatible con WebView de WhatsApp.
- **Criterio de verificación:** Pruebas en sandbox de Mercado Pago (aprobado, pendiente, rechazado y reenvío idempotente de webhook) + prueba real en navegador embebido de WhatsApp (Android/iOS).

### Slice 6D · Notificaciones, Reportes, Open Graph y Hardening (`api + web + ops`)
- **Objetivo:** Completar operación, comunicación con invitados y seguridad de producción antes del despliegue final.
- **Entregables:**
  - Notificaciones no bloqueantes: correo a novios/admin al recibir un abono, correo automático de agradecimiento al invitado al pasar a `APPROVED` y espejo opcional en Google Sheets (pestaña `Regalos`).
  - Exportación CSV de abonos desde `/admin` (filtrable por evento, estado y método).
  - Etiquetas **Open Graph** (`og:title`, `og:description`, `og:image`) para previsualización elegante en WhatsApp.
  - Checklist de producción en `docs/05-DESPLIEGUE-COOLIFY-GHCR.md`: `VITE_SHOW_THEME_SWITCHER=false`, backups diarios automáticos (PostgreSQL + `uploads_data` / `private-uploads` o R2 privado), límites diarios de Yape/Plin y revisión de plazos de liberación en Mercado Pago.
- **Criterio de verificación:** Correos no bloqueantes verificados, CSV descargable, preview de WhatsApp correcta y checklist de Coolify listo.

### Slice 6E · Foto del Lugar y Música de Fondo (`db + api + web`)
- **Objetivo:** Permitir subir desde `/admin` la foto referencial del local/ceremonia y un archivo de audio como música de fondo de la invitación.
- **Entregables:**
  - Migración Prisma agregando en `Event`: `venueImageUrl`, `venueStorageKey`, `backgroundMusicUrl`, `backgroundMusicStorageKey` y `backgroundMusicTitle`.
  - Extensión de `StorageService` con `uploadAudio` (MP3, M4A, OGG, WAV hasta 15 MB) y ajuste `client_max_body_size 20M` en `apps/web/nginx.conf`.
  - Endpoints admin `POST/DELETE /api/admin/events/:slug/venue-image` y `POST/DELETE /api/admin/events/:slug/music`.
  - Sección **Foto del Lugar** y **Música de Fondo** en `/admin → Fotos y Audio`.
  - Foto del local integrada en las 3 vistas (Opciones A, B y C) y componente flotante `<MusicPlayer />` persistente que inicia al abrir el sobre (compatible con políticas de autoplay en móvil/WhatsApp).
- **Criterio de verificación:** Migración aplicada en local, subida/eliminación de foto del local y audio verificadas, `typecheck`, tests y `build` verdes.

---

## Fase 2 — Boda Religiosa (marzo / abril)

### Slice 7 · Invitaciones Personalizadas por Token y Cupos *(Adelantado para Civil y Religiosa — Flexible / Estricto)*
Reutiliza `GuestGroup`, `Event.requiresToken` y `RsvpResponse.guestGroupId` ya presentes en la BD (sin migraciones nuevas ni QR obligatorio en boda civil):

#### Slice 7A · API de Invitados Personalizados y Tokens Flexibles (`api`)
- `GET /api/invites/:token` devuelve evento + datos públicos de `GuestGroup` (`groupName`, `maxGuests`, estado de respuesta).
- `POST /api/events/:slug/rsvp` acepta `inviteToken?`: vincula `guestGroupId`, evita doble respuesta del mismo grupo y **solo exige token / tope `maxGuests`** cuando `Event.requiresToken = true` (modo estricto para Boda Religiosa; modo flexible visual en Boda Civil).
- Toggle `requiresToken` habilitado en `PATCH /api/admin/events/:slug`.
- CRUD admin en `/api/admin/events/:slug/guests` y `/api/admin/guests/:id` (+ regeneración de token).

#### Slice 7B · UI `/i/:token`, Saludo Personalizado y Pestaña Invitados en `/admin` (`web`)
- Ruta `/i/:token` reutilizando `InvitationPage.tsx`.
- Saludo *"Para: {groupName}"* en el sobre cerrado (`EnvelopeIntro`) y portada de las 3 vistas (Opciones A, B y C).
- Prellenado de nombre en formulario de confirmación (y sugerencia/límite de `maxGuests` según `requiresToken`) y en el modal de regalos.
- Switch *"Exigir enlace personal y cupo estricto"* en `EventSettingsTab.tsx`.
- Nueva pestaña **Invitados** en `/admin`: crear/editar familias o invitados, ver estado (*Pendiente / Confirmó / No asiste*), **copiar enlace `/i/:token`** y botón **Enviar por WhatsApp** (`wa.me`).

### Slice 8 · Generación de Pase QR (Token seguro + Tarjeta PNG/PDF)
- Generación de `qrToken` al confirmar asistencia y descarga inmediata del pase en web.

### Slice 9 · Gestión Masiva Excel/CSV, Recepción Separada, Vista D y Mejoras UX *(Completado)*

#### Slice 9A · Recepción / Fiesta separada y cupo estricto con token (`db + api`)
- Migración Prisma `20261227165957_add_separate_reception_venue` agregando campos opcionales en `Event`: `hasSeparateReception`, `receptionDate`, `receptionVenueName`, `receptionVenueAddress`, `receptionMapUrl`, `receptionImageUrl`, `receptionStorageKey`.
- Nuevos endpoints admin `POST/DELETE /api/admin/events/:slug/reception-image` (máx. 8 MB).
- `UpdateEventDto` ampliado con campos de recepción y `themePreset: 'royal-botanical'`.
- `POST /api/events/:slug/rsvp` ahora bloquea `guestCount > guestGroup.maxGuests` siempre que llegue `inviteToken` (incluso si `requiresToken = false`).

#### Slice 9B · Recepción / Fiesta en `/admin` y vistas + selector de cupos (`web`)
- Switch *«La recepción / fiesta es en otro lugar»* en `EventSettingsTab.tsx` y uploader opcional en `PhotosTab.tsx`.
- Bloques separados **Ceremonia** y **Recepción / Fiesta** en Opciones A, B y C (con `.ics` y resumen lateral RSVP actualizados) manteniendo compatibilidad con eventos de un solo lugar.
- Selector de cantidad de personas limitado a `1..guestGroup.maxGuests` en todas las vistas cuando hay enlace `/i/:token`.

#### Slice 9C · Vista D (`royal-botanical`), Nota de Vestimenta y Cita Bíblica (`db + api + web`)
- Decoraciones florales optimizadas a WebP sin halo rosado (`apps/web/public/decorations/royal-floral-bl.webp` y `royal-floral-tr.webp`).
- Nueva **Vista D (`royal-botanical`)**: estructura de Opción A con paleta Azul Prusia/Dorado y fondo animado de Opción C, anchos equilibrados y formulario RSVP de 2 columnas.
- Migración `20261227190728_add_dress_code_note_and_quote`: campos opcionales `dressCodeNote`, `quoteText` y `quoteAuthor` en `Event` + componente `<QuoteSection />` integrado en las 4 vistas.

#### Slice 9D · Importación masiva Excel/CSV (`api`)
- `exceljs` instalado en `apps/api` + helper compartido `src/common/spreadsheet.util.ts` (lectura `.xlsx`/`.csv` UTF-8 BOM, delimitadores `,`/`;` y plantillas descargables).
- Endpoints de **plantilla**, **preview** y **commit** (transacción Prisma, omisión de duplicados por defecto) para **Invitados** (`/api/admin/events/:slug/guests/import/*`) y **Regalos** (`/api/admin/events/:slug/gifts/items/import/*`).
- Pruebas unitarias en `src/common/spreadsheet.util.spec.ts`.

#### Slice 9E · UI de Importación Masiva en `/admin` (`web`)
- Modal reutilizable `BulkImportModal.tsx` (descarga `.xlsx`/`.csv`, vista previa con badges *Nuevo / Duplicado / Error* y resumen) integrado en `GuestsTab.tsx` y `GiftsTab.tsx`.

#### Slice 9F · Modales de Edición, Título de Música Opcional y Fecha Límite por Regalo (`db + api + web`)
- Migración `20261228035705_add_music_title_toggle_and_gift_deadline`: `Event.showMusicTitle` (`@default(false)`) y `GiftItem.deadlineAt` (`DateTime?`).
- `<MusicPlayer />` muestra solo iconos por defecto, con checkbox en `/admin → Fotos y Audio` para activar/desactivar el título.
- Formularios de crear/editar en `GuestsTab.tsx` y `GiftsTab.tsx` convertidos a modales centrados.
- Fecha límite opcional por regalo: bloquea nuevos abonos/checkouts en API si venció y muestra *«Hasta el ...»* o *«Plazo finalizado»* en la invitación pública.

### Slice 10 · Check-in en Puerta con Cámara
- Vista `/checkin` protegida por rol/PIN para escanear QR desde el celular con soporte de **ingreso parcial** (`checkedInCount` / `guestCount` + `CheckinLog`).

### Slice 11 (Opcional) · Automatización WhatsApp
- Envío automático del pase QR por WhatsApp al confirmar (`Evolution API` o Meta Cloud API) y recordatorios previos al evento.
