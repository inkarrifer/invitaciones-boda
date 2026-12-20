# Arquitectura del Proyecto — Invitaciones Boda

## 1. Visión General

Plataforma web de invitaciones digitales de boda con confirmación de asistencia (RSVP), mesa de regalos integrada y panel de administración dinámico, diseñada en **tres etapas** sobre una misma base de código y base de datos:

- **Fase 1 — Boda Civil (25 de enero):** Invitación web íntima y estética con **tres estilos seleccionables** (Opción A marfil/botánica con sobre interactivo, Opción B nocturno dorado con fondo estelar animado y Opción C editorial azul prusia y dorado), formulario breve de confirmación, registro en PostgreSQL, espejo automático a Google Sheets, notificación por email, botón final `wa.me` prellenado del lado del invitado y **panel `/admin`** con gestión de usuarios, edición del evento y galería de fotos.
- **Fase 1.5 — Familia, Testigos y Mesa de Regalos (transversal Civil y Religiosa):** Gestión dinámica de padres, testigos y padrinos (`EventHonoree`), selector multi-evento en `/admin`, catálogo de regalos compartido (`GiftRegistry`) con visibilidad configurable por evento, aportes parciales opcionales y *Lluvia de sobres*, pagos manuales (**Yape, Plin, Transferencia**) con comprobantes privados verificables desde `/admin` y pagos con tarjeta mediante **Mercado Pago Checkout Pro** (con interfaz preparada para futura incorporación de **Checkout Bricks**).
- **Fase 2 — Boda Religiosa (marzo / abril):** Enlaces personalizados por invitado/familia con control de cupos, generación de pase QR único (PNG/PDF), asignación de mesas y check-in en puerta con cámara e ingreso parcial.

---

## 2. Stack Tecnológico

| Capa | Tecnología | Motivo |
| :--- | :--- | :--- |
| **Monorepo** | `pnpm` workspaces | Mismo estándar que `saas-erp` y `saas-catalog-sync`. |
| **Frontend (`apps/web`)** | `React 19` + `Vite 6` + `Tailwind CSS v4` + `Framer Motion` + `react-router-dom` | Rápido de desarrollar, estático en producción (0 MB extra de RAM en Node), animaciones fluidas y rutas `/` + `/admin`. |
| **Backend (`apps/api`)** | `Nest.js 11` + `Prisma ORM 6` + `JWT` + `bcryptjs` | Tipado estricto, modular, autenticación con roles y reutilizable para Fase 2 sin `n8n`. |
| **Base de Datos** | `PostgreSQL` | Fuente de verdad única para usuarios, eventos, fotos, RSVP y check-in. |
| **Almacenamiento de Fotos** | `StorageService` adaptable (`STORAGE_DRIVER=local \| r2`) | **Por defecto local en VPS (`uploads/`)** con volumen persistente Docker; conmutable a **Cloudflare R2 (S3)** por variables de entorno sin cambiar código de negocio. |
| **Integraciones Fase 1 / 1.5** | Google Sheets API (`@googleapis/sheets`) + SMTP (`nodemailer`) + `wa.me` + Mercado Pago (`Checkout Pro`) | Espejo inmediato en Sheets, cobro automático con tarjeta vía webhook firmado y respaldo en el panel `/admin`. |
| **Despliegue** | Docker Compose en VPS (2 vCPU, 8 GB RAM, 100 GB SSD) | Aislado de otros proyectos, proxy inverso con SSL. |

---

## 3. Estructura del Monorepo

```text
invitaciones-boda/
├── apps/
│   ├── api/                 # Backend Nest.js + Prisma + Auth + Storage
│   └── web/                 # Frontend React + Vite + Tailwind v4 (/ y /admin)
├── docs/                    # Arquitectura, esquema Prisma y plan de slices
├── packages/                # Tipos/DTOs compartidos (si aplica)
├── uploads/                 # Almacenamiento local de fotos (cuando STORAGE_DRIVER=local)
├── pnpm-workspace.yaml
└── README.md
```

---

## 4. Almacenamiento Versátil de Imágenes (`StorageService`)

El módulo `StorageModule` expone una interfaz única (`uploadImage`, `deleteImage`) con dos drivers seleccionables mediante `STORAGE_DRIVER`:

1. **`local` (por defecto):** Guarda archivos optimizados/validados en disco (`UPLOAD_DIR=./uploads`) y los sirve bajo `/uploads/...`. En producción con Docker se monta un volumen persistente.
2. **`r2` (Cloudflare R2 / S3 compatible):** Sube archivos vía `@aws-sdk/client-s3` al bucket configurado y guarda la URL pública (`R2_PUBLIC_URL`) en base de datos.

### 4.1 Almacenamiento Privado de Comprobantes (Fase 1.5)

Los comprobantes/capturas de **Yape, Plin y Transferencia** nunca se sirven bajo `/uploads/` público:
- En modo `local`, se guardan en un directorio privado separado (ej. `PRIVATE_UPLOAD_DIR=./private-uploads`, montado en volumen persistente en producción).
- En modo `r2`, se suben bajo prefijo privado sin URL pública directa.
- Su lectura se realiza exclusivamente a través de `GET /api/admin/gifts/contributions/:id/receipt`, protegido con JWT (`ADMIN` / `COUPLE`).

---

## 5. Autenticación y Panel de Usuarios (`/admin`)

- **Modelo `User`:** Soporta roles `ADMIN` (control total + creación/edición de usuarios) y `COUPLE` (gestión de eventos, fotos y confirmaciones).
- **Seguridad:** Contraseñas hasheadas con `bcryptjs` y sesiones mediante `JWT` (`@nestjs/jwt`).
- **Bootstrap:** `seed.ts` crea el usuario `ADMIN` inicial si no existe (usando `ADMIN_EMAIL` y `ADMIN_PASSWORD` o valores por defecto de desarrollo).

---

## 6. Flujo de Confirmación — Fase 1 (Boda Civil)

```text
Invitado abre link (WhatsApp)
        │
        ▼
Sobre interactivo 3D (clic en sello) ──► Invitación (Hero + Fotos + Detalles + Mapa)
        │
        ▼
Llena formulario breve y pulsa "Confirmar asistencia"
        │
        ▼
POST /api/events/:slug/rsvp (Nest.js)
        ├──► Guarda en PostgreSQL (RsvpResponse) [síncrono]
        ├──► Responde 201 al front con URL wa.me prellenada
        └──► En segundo plano (no bloqueante):
                ├──► Agrega fila en Google Sheets (sheetSynced = true)
                └──► Envía email de aviso a los novios
        │
        ▼
Pantalla de éxito en Web:
"¡Confirmación registrada!" + Botón "Avisar por WhatsApp a los novios"
```

---

## 7. Arquitectura de Mesa de Regalos y Pagos — Fase 1.5

### 7.1 Modelo Compartido Multi-evento (`GiftRegistry`)
- `Event.giftRegistryId` vincula `boda-civil` y `boda-religiosa` a una **misma mesa de regalos** por defecto para conservar el progreso acumulado y evitar duplicar artículos.
- Cada `GiftItem` admite `visibleIn` (`ALL` | `CIVIL` | `RELIGIOUS`), `allowPartial`, `minContribution`, `allowOverfund` e `isFreeAmount` (*Lluvia de sobres*).
- Cada `GiftContribution` guarda `eventId` para reportar ingresos por separado en `/admin`.

### 7.2 Flujo Manual (Yape, Plin, Transferencia) vs. Pasarela de Tarjeta

```text
Invitado pulsa "Regalar / Aportar" en un ítem (o Lluvia de sobres)
        │
        ├──► Pago Manual (Yape / Plin / Transferencia)
        │       ├──► Modal muestra QR descargable + número/CCI con copia en 1 toque
        │       ├──► POST /api/events/:slug/gifts/:giftId/contributions (rate-limited)
        │       ├──► Guarda comprobante en storage privado + registro PENDING_VERIFICATION
        │       ├──► Si allowPartial = false: reserva temporal (TTL ej. 24h) anti-doble compra
        │       ├──► Devuelve botón wa.me prellenado + notificación no bloqueante
        │       └──► En /admin: ADMIN/COUPLE aprueba o rechaza (auditoría reviewedById/reviewedAt)
        │               └──► APPROVED actualiza barra de progreso + correo de agradecimiento
        │
        └──► Pago con Tarjeta (PaymentGatewayService -> Mercado Pago Checkout Pro)
                ├──► POST /api/events/:slug/gifts/:giftId/checkout
                ├──► Crea GiftContribution (INITIATED) + preferencia en MP (cuenta de los novios)
                ├──► Redirección directa (window.location.href) compatible con WebView WhatsApp
                └──► POST /api/webhooks/mercadopago (firma HMAC + consulta API MP + idempotencia)
                        ├──► in_process / pending -> PENDING_VERIFICATION (no suma progreso)
                        ├──► approved -> APPROVED (suma progreso + correo de agradecimiento)
                        └──► rejected / cancelled -> REJECTED / CANCELLED
```

### 7.3 Interfaz Desacoplada `PaymentGatewayService`
El backend encapsula el proveedor de pagos detrás de una interfaz común (`createCheckout`, `handleWebhook`, `getPaymentStatus`):
- **Implementación inicial:** `MercadoPagoProProvider` (Checkout Pro).
- **Extensión futura sin refactors de BD:** `MercadoPagoBricksProvider` (Payment Brick embebido en la invitación) u otro proveedor local.
- **Seguridad:** Las credenciales privadas (`MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`) viven únicamente en variables de entorno del servidor; nunca se almacenan ni exponen al frontend.
