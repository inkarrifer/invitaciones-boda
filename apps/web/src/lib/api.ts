export type RsvpStatus = 'CONFIRMED' | 'DECLINED';
export type UserRole = 'ADMIN' | 'COUPLE';
export type HonoreeRole =
  | 'BRIDE_PARENT'
  | 'GROOM_PARENT'
  | 'WITNESS'
  | 'GODPARENT';
export type CurrencyCode = 'PEN' | 'USD';
export type GiftVisibility = 'ALL' | 'CIVIL' | 'RELIGIOUS';
export type PaymentMethodType =
  | 'YAPE'
  | 'PLIN'
  | 'BANK_TRANSFER'
  | 'CARD_GATEWAY';
export type ContributionStatus =
  | 'INITIATED'
  | 'PENDING_VERIFICATION'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED';

export interface GiftRegistryPublic {
  name: string;
  defaultCurrency: CurrencyCode;
  acceptingContributions: boolean;
  closesAt: string | null;
  isOpen: boolean;
}

export interface PublicGiftItem {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  price: number;
  currency: CurrencyCode;
  imageUrl: string | null;
  allowPartial: boolean;
  minContribution: number | null;
  allowOverfund: boolean;
  isFreeAmount: boolean;
  deadlineAt: string | null;
  isDeadlinePassed: boolean;
  sortOrder: number;
  raisedAmount: number;
  remainingAmount: number;
  isGoalReached: boolean;
  isReserved: boolean;
}

export interface PublicGiftsResponse {
  registry: GiftRegistryPublic | null;
  items: PublicGiftItem[];
  hasPaymentMethods: boolean;
}

export interface GiftPaymentMethodPublic {
  id: string;
  type: PaymentMethodType;
  label: string;
  currency: CurrencyCode | null;
  phoneNumber: string | null;
  accountHolder: string | null;
  bankName: string | null;
  accountNumber: string | null;
  cci: string | null;
  qrImageUrl: string | null;
  provider: string | null;
  instructions: string | null;
}

export interface CreateContributionResponse {
  id: string;
  giftTitle: string;
  amount: number;
  currency: CurrencyCode;
  methodLabel: string;
  status: ContributionStatus;
  hasReceipt: boolean;
  whatsappUrl: string | null;
  createdAt: string;
}

export interface AdminGiftItem extends PublicGiftItem {
  registryId: string;
  visibleIn: GiftVisibility;
  isActive: boolean;
  pendingAmount: number;
  approvedCount: number;
  pendingCount: number;
}

export interface AdminGiftPaymentMethod extends GiftPaymentMethodPublic {
  registryId: string;
  sortOrder: number;
  isActive: boolean;
}

export type PaymentProvider = 'MERCADOPAGO_PRO' | 'MERCADOPAGO_BRICKS';

export interface GatewayConfigStatus {
  provider: PaymentProvider;
  configured: boolean;
  sandbox: boolean;
  accessTokenConfigured: boolean;
  publicKeyConfigured: boolean;
  webhookSecretConfigured: boolean;
  publicWebUrlConfigured: boolean;
  missingEnvVars: string[];
  webhookPath: string;
}

export interface CreateCheckoutResponse {
  contributionId: string;
  provider: PaymentProvider;
  checkoutUrl: string;
  sandbox: boolean;
}

export interface PublicContributionStatusResponse {
  id: string;
  status: ContributionStatus;
  methodType: PaymentMethodType;
  amount: number;
  currency: CurrencyCode;
  gatewayStatus: string | null;
  paidAt: string | null;
  giftTitle: string;
}

export interface AdminGiftRegistryResponse {
  registry: {
    id: string;
    name: string;
    defaultCurrency: CurrencyCode;
    acceptingContributions: boolean;
    closesAt: string | null;
    reservationTtlHours: number;
    isActive: boolean;
    isOpen: boolean;
    linkedEvents: { slug: string; title: string; type: 'CIVIL' | 'RELIGIOUS' }[];
  };
  gatewayConfigured: boolean;
  gatewayStatus?: GatewayConfigStatus;
  items: AdminGiftItem[];
  paymentMethods: AdminGiftPaymentMethod[];
}

export interface AdminContributionItem {
  id: string;
  giftItemId: string;
  methodType: PaymentMethodType;
  guestName: string;
  guestEmail: string | null;
  guestPhone: string | null;
  message: string | null;
  amount: number;
  currency: CurrencyCode;
  status: ContributionStatus;
  operationCode: string | null;
  hasReceipt: boolean;
  reviewedAt: string | null;
  reviewNotes: string | null;
  gatewayProvider: string | null;
  gatewayStatus: string | null;
  paidAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  giftItem: { title: string; isFreeAmount: boolean };
  event: { slug: string; title: string; type: 'CIVIL' | 'RELIGIOUS' };
  paymentMethod: { label: string } | null;
  reviewedBy: { id: string; name: string; email: string } | null;
}

export interface AdminContributionsResponse {
  summary: {
    totalCount: number;
    approvedCount: number;
    pendingCount: number;
    rejectedCount: number;
    approvedTotals: { PEN: number; USD: number };
    pendingTotals: { PEN: number; USD: number };
    byEvent: Record<string, number>;
    byMethod: Record<string, number>;
  };
  contributions: AdminContributionItem[];
}

export interface EventHonoree {
  id?: string;
  role: HonoreeRole;
  fullName: string;
  label?: string | null;
  sortOrder?: number;
}

export interface EventPhoto {
  id: string;
  url: string;
  caption: string | null;
  sortOrder?: number;
}

export interface PublicEvent {
  slug: string;
  type: 'CIVIL' | 'RELIGIOUS';
  title: string;
  coupleNames: string;
  welcomeMessage: string | null;
  storyText: string | null;
  giftInfo: string | null;
  eventDate: string;
  venueName: string;
  venueAddress: string;
  mapUrl: string | null;
  dressCode: string | null;
  dressCodeNote: string | null;
  quoteText: string | null;
  quoteAuthor: string | null;
  coverImageUrl: string | null;
  venueImageUrl: string | null;
  hasSeparateReception: boolean;
  receptionDate: string | null;
  receptionVenueName: string | null;
  receptionVenueAddress: string | null;
  receptionMapUrl: string | null;
  receptionImageUrl: string | null;
  backgroundMusicUrl: string | null;
  backgroundMusicTitle: string | null;
  showMusicTitle: boolean;
  themePreset: string;
  requiresToken: boolean;
  photos: EventPhoto[];
  honorees: EventHonoree[];
}

export interface AdminEventSummary {
  id: string;
  slug: string;
  type: 'CIVIL' | 'RELIGIOUS';
  title: string;
  coupleNames: string;
  eventDate: string;
  isActive: boolean;
  _count: {
    responses: number;
    photos: number;
  };
}

export interface PublicGuestGroup {
  id: string;
  inviteToken: string;
  groupName: string;
  maxGuests: number;
  tableNumber: string | null;
  alreadyResponded: boolean;
  existingRsvp: {
    id: string;
    fullName: string;
    status: RsvpStatus;
    guestCount: number;
    createdAt: string;
  } | null;
}

export interface PublicInviteResponse {
  event: PublicEvent;
  guestGroup: PublicGuestGroup;
}

export interface AdminGuestGroupItem {
  id: string;
  inviteToken: string;
  invitePath: string;
  groupName: string;
  phone: string | null;
  maxGuests: number;
  tableNumber: string | null;
  createdAt: string;
  latestRsvp: {
    id: string;
    fullName: string;
    status: RsvpStatus;
    guestCount: number;
    createdAt: string;
  } | null;
}

export interface AdminGuestsResponse {
  event: {
    slug: string;
    title: string;
    coupleNames: string;
    requiresToken: boolean;
  };
  summary: {
    totalGroups: number;
    confirmedGroups: number;
    declinedGroups: number;
    pendingGroups: number;
    totalAllocatedSeats: number;
    totalConfirmedSeats: number;
  };
  guests: AdminGuestGroupItem[];
}

export interface AdminEvent extends PublicEvent {
  id: string;
  whatsappNumber: string | null;
  googleSheetId: string | null;
  isActive: boolean;
}

export interface CreateRsvpPayload {
  fullName: string;
  phone?: string;
  email?: string;
  status: RsvpStatus;
  guestCount?: number;
  companionNames?: string;
  dietaryNotes?: string;
  messageToCouple?: string;
  inviteToken?: string;
}

export interface CreateRsvpResponse {
  id: string;
  fullName: string;
  status: RsvpStatus;
  guestCount: number;
  createdAt: string;
  eventSlug: string;
  whatsappUrl: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive?: boolean;
  createdAt?: string;
}

export interface AdminRsvpItem {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  status: RsvpStatus;
  guestCount: number;
  companionNames: string | null;
  dietaryNotes: string | null;
  messageToCouple: string | null;
  sheetSynced: boolean;
  sheetSyncError: string | null;
  createdAt: string;
  guestGroup?: {
    id: string;
    groupName: string;
  } | null;
}

export interface AdminRsvpsResponse {
  summary: {
    totalResponses: number;
    confirmedResponses: number;
    declinedResponses: number;
    totalConfirmedGuests: number;
  };
  responses: AdminRsvpItem[];
}

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const TOKEN_STORAGE_KEY = 'invitaciones_boda_token';
const RSVP_STORAGE_PREFIX = 'invitaciones_boda_rsvp_';

export function getSavedRsvp(slug: string): CreateRsvpResponse | null {
  try {
    const raw = localStorage.getItem(`${RSVP_STORAGE_PREFIX}${slug}`);
    if (!raw) return null;
    return JSON.parse(raw) as CreateRsvpResponse;
  } catch {
    return null;
  }
}

export function saveRsvpLocally(slug: string, response: CreateRsvpResponse) {
  try {
    localStorage.setItem(
      `${RSVP_STORAGE_PREFIX}${slug}`,
      JSON.stringify(response),
    );
  } catch {
    // Ignorar errores de almacenamiento privado
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function parseErrorMessage(res: Response, fallback: string) {
  const body = await res.json().catch(() => null);
  if (Array.isArray(body?.message)) return String(body.message[0]);
  if (typeof body?.message === 'string') return body.message;
  return fallback;
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getStoredToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

export async function fetchEvent(slug: string): Promise<PublicEvent> {
  const res = await fetch(`${API_BASE}/api/events/${encodeURIComponent(slug)}`);
  if (!res.ok) {
    throw new Error('No se pudo cargar la información de la invitación.');
  }
  return res.json();
}

export async function fetchInviteByToken(
  token: string,
): Promise<PublicInviteResponse> {
  const res = await fetch(
    `${API_BASE}/api/invites/${encodeURIComponent(token)}`,
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(
        res,
        'El enlace de invitación no es válido o ya no está disponible.',
      ),
    );
  }
  return res.json();
}

export async function submitRsvp(
  slug: string,
  payload: CreateRsvpPayload,
): Promise<CreateRsvpResponse> {
  const res = await fetch(
    `${API_BASE}/api/events/${encodeURIComponent(slug)}/rsvp`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(
        res,
        'No pudimos registrar tu confirmación. Intenta nuevamente.',
      ),
    );
  }
  return res.json();
}

export async function loginAdmin(
  email: string,
  password: string,
): Promise<{ accessToken: string; user: AuthUser }> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Credenciales inválidas'));
  }
  return res.json();
}

export async function fetchMe(): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/api/auth/me`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error('Sesión no válida');
  }
  return res.json();
}

export async function fetchAdminEvents(): Promise<AdminEventSummary[]> {
  const res = await fetch(`${API_BASE}/api/admin/events`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error cargando eventos'));
  }
  return res.json();
}

export async function fetchAdminEvent(slug: string): Promise<AdminEvent> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}`,
    { headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error cargando evento'));
  }
  return res.json();
}

export async function updateAdminEvent(
  slug: string,
  payload: Partial<{
    title: string;
    coupleNames: string;
    welcomeMessage: string | null;
    storyText: string | null;
    giftInfo: string | null;
    eventDate: string;
    venueName: string;
    venueAddress: string;
    mapUrl: string | null;
    dressCode: string | null;
    dressCodeNote: string | null;
    quoteText: string | null;
    quoteAuthor: string | null;
    hasSeparateReception: boolean;
    receptionDate: string | null;
    receptionVenueName: string | null;
    receptionVenueAddress: string | null;
    receptionMapUrl: string | null;
    showMusicTitle: boolean;
    themePreset: string;
    whatsappNumber: string | null;
    googleSheetId: string | null;
    requiresToken: boolean;
    isActive: boolean;
    honorees: { role: HonoreeRole; fullName: string; label?: string | null }[];
  }>,
): Promise<AdminEvent> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}`,
    {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error guardando cambios'));
  }
  return res.json();
}

export async function uploadCoverPhoto(
  slug: string,
  file: File,
): Promise<{ slug: string; coverImageUrl: string }> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/cover`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error subiendo portada'));
  }
  return res.json();
}

export async function deleteCoverPhoto(slug: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/cover`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error eliminando portada'));
  }
}

export async function uploadVenueImage(
  slug: string,
  file: File,
): Promise<{ slug: string; venueImageUrl: string }> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/venue-image`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error subiendo foto del lugar'),
    );
  }
  return res.json();
}

export async function deleteVenueImage(slug: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/venue-image`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error eliminando foto del lugar'),
    );
  }
}

export async function uploadReceptionImage(
  slug: string,
  file: File,
): Promise<{ slug: string; receptionImageUrl: string }> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/reception-image`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error subiendo foto de la recepción'),
    );
  }
  return res.json();
}

export async function deleteReceptionImage(slug: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/reception-image`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error eliminando foto de la recepción'),
    );
  }
}

export async function uploadBackgroundMusic(
  slug: string,
  file: File,
  title?: string,
): Promise<{
  slug: string;
  backgroundMusicUrl: string;
  backgroundMusicTitle: string | null;
}> {
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/music`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error subiendo música de fondo'),
    );
  }
  return res.json();
}

export async function deleteBackgroundMusic(slug: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/music`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error eliminando música de fondo'),
    );
  }
}

export async function uploadGalleryPhoto(
  slug: string,
  file: File,
  caption?: string,
): Promise<EventPhoto> {
  const formData = new FormData();
  formData.append('file', file);
  if (caption) formData.append('caption', caption);
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/photos`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error subiendo foto'));
  }
  return res.json();
}

export async function deleteGalleryPhoto(photoId: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/photos/${encodeURIComponent(photoId)}`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error eliminando foto'));
  }
}

export async function fetchAdminRsvps(
  slug: string,
): Promise<AdminRsvpsResponse> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/rsvps`,
    { headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error cargando RSVPs'));
  }
  return res.json();
}

export async function deleteAdminRsvp(rsvpId: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/rsvps/${encodeURIComponent(rsvpId)}`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error eliminando confirmación'),
    );
  }
}

export async function fetchUsers(): Promise<AuthUser[]> {
  const res = await fetch(`${API_BASE}/api/admin/users`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error cargando usuarios'));
  }
  return res.json();
}

export async function createUser(payload: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/api/admin/users`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error creando usuario'));
  }
  return res.json();
}

export async function updateUser(
  id: string,
  payload: Partial<{
    name: string;
    role: UserRole;
    isActive: boolean;
    password: string;
  }>,
): Promise<AuthUser> {
  const res = await fetch(
    `${API_BASE}/api/admin/users/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error actualizando usuario'),
    );
  }
  return res.json();
}

// ============================================================
// Mesa de Regalos — API Pública y Admin
// ============================================================

export function formatMoney(amount: number, currency: CurrencyCode = 'PEN'): string {
  const symbol = currency === 'USD' ? 'US$' : 'S/';
  const hasDecimals = Math.abs(amount % 1) > 0.001;
  return `${symbol} ${amount.toLocaleString('es-PE', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export async function fetchPublicGifts(
  slug: string,
): Promise<PublicGiftsResponse> {
  const res = await fetch(
    `${API_BASE}/api/events/${encodeURIComponent(slug)}/gifts`,
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo cargar la mesa de regalos.'),
    );
  }
  return res.json();
}

export async function fetchPublicPaymentMethods(
  slug: string,
): Promise<GiftPaymentMethodPublic[]> {
  const res = await fetch(
    `${API_BASE}/api/events/${encodeURIComponent(slug)}/gifts/payment-methods`,
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(
        res,
        'No se pudieron cargar los métodos de pago.',
      ),
    );
  }
  return res.json();
}

export async function submitGiftContribution(
  slug: string,
  giftId: string,
  payload: {
    paymentMethodId: string;
    guestName: string;
    guestEmail?: string;
    guestPhone?: string;
    message?: string;
    amount: string;
    currency?: CurrencyCode;
    operationCode?: string;
    receiptFile?: File | null;
  },
): Promise<CreateContributionResponse> {
  const formData = new FormData();
  formData.append('paymentMethodId', payload.paymentMethodId);
  formData.append('guestName', payload.guestName);
  formData.append('amount', payload.amount);
  if (payload.guestEmail) formData.append('guestEmail', payload.guestEmail);
  if (payload.guestPhone) formData.append('guestPhone', payload.guestPhone);
  if (payload.message) formData.append('message', payload.message);
  if (payload.currency) formData.append('currency', payload.currency);
  if (payload.operationCode) {
    formData.append('operationCode', payload.operationCode);
  }
  if (payload.receiptFile) formData.append('receipt', payload.receiptFile);

  const res = await fetch(
    `${API_BASE}/api/events/${encodeURIComponent(slug)}/gifts/${encodeURIComponent(giftId)}/contributions`,
    { method: 'POST', body: formData },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo registrar tu aporte.'),
    );
  }
  return res.json();
}

export async function fetchAdminGiftRegistry(
  slug: string,
): Promise<AdminGiftRegistryResponse> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/gifts`,
    { headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error cargando mesa de regalos'),
    );
  }
  return res.json();
}

export async function updateAdminGiftRegistry(
  slug: string,
  payload: Partial<{
    name: string;
    defaultCurrency: CurrencyCode;
    acceptingContributions: boolean;
    closesAt: string | null;
    reservationTtlHours: number;
    isActive: boolean;
  }>,
) {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/gifts/registry`,
    {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error actualizando configuración'),
    );
  }
  return res.json();
}

export async function createAdminGiftItem(
  slug: string,
  payload: {
    title: string;
    description?: string | null;
    category?: string | null;
    price: string;
    currency: CurrencyCode;
    visibleIn: GiftVisibility;
    allowPartial: boolean;
    minContribution?: string | null;
    allowOverfund: boolean;
    isFreeAmount: boolean;
    deadlineAt?: string | null;
    sortOrder?: number;
    isActive?: boolean;
  },
) {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/gifts/items`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error creando regalo'));
  }
  return res.json();
}

export async function updateAdminGiftItem(
  id: string,
  payload: Partial<{
    title: string;
    description: string | null;
    category: string | null;
    price: string;
    currency: CurrencyCode;
    visibleIn: GiftVisibility;
    allowPartial: boolean;
    minContribution: string | null;
    allowOverfund: boolean;
    isFreeAmount: boolean;
    deadlineAt: string | null;
    sortOrder: number;
    isActive: boolean;
  }>,
) {
  const res = await fetch(
    `${API_BASE}/api/admin/gifts/items/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error actualizando regalo'));
  }
  return res.json();
}

export async function deleteAdminGiftItem(id: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/gifts/items/${encodeURIComponent(id)}`,
    { method: 'DELETE', headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error eliminando regalo'));
  }
}

export async function uploadAdminGiftItemImage(
  id: string,
  file: File,
): Promise<{ id: string; imageUrl: string }> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(
    `${API_BASE}/api/admin/gifts/items/${encodeURIComponent(id)}/image`,
    { method: 'POST', headers: authHeaders(), body: formData },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error subiendo imagen del regalo'),
    );
  }
  return res.json();
}

export async function deleteAdminGiftItemImage(id: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/gifts/items/${encodeURIComponent(id)}/image`,
    { method: 'DELETE', headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error eliminando imagen del regalo'),
    );
  }
}

export async function createCardCheckout(
  slug: string,
  giftId: string,
  payload: {
    paymentMethodId?: string;
    guestName: string;
    guestEmail?: string;
    guestPhone?: string;
    message?: string;
    amount: string;
  },
): Promise<CreateCheckoutResponse> {
  const res = await fetch(
    `${API_BASE}/api/events/${encodeURIComponent(slug)}/gifts/${encodeURIComponent(giftId)}/checkout`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(
        res,
        'No se pudo iniciar el pago con tarjeta. Intenta nuevamente.',
      ),
    );
  }
  return res.json();
}

export async function fetchPublicContributionStatus(
  slug: string,
  contributionId: string,
  paymentId?: string | null,
): Promise<PublicContributionStatusResponse> {
  const query = paymentId
    ? `?paymentId=${encodeURIComponent(paymentId)}`
    : '';
  const res = await fetch(
    `${API_BASE}/api/events/${encodeURIComponent(slug)}/gifts/contributions/${encodeURIComponent(contributionId)}/status${query}`,
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo consultar el estado del pago.'),
    );
  }
  return res.json();
}

export async function createAdminPaymentMethod(
  slug: string,
  payload: {
    type: PaymentMethodType;
    label: string;
    currency?: CurrencyCode | null;
    phoneNumber?: string | null;
    accountHolder?: string | null;
    bankName?: string | null;
    accountNumber?: string | null;
    cci?: string | null;
    provider?: PaymentProvider | null;
    instructions?: string | null;
    isActive?: boolean;
  },
) {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/gifts/payment-methods`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error creando método de pago'),
    );
  }
  return res.json();
}

export async function updateAdminPaymentMethod(
  id: string,
  payload: Partial<{
    type: PaymentMethodType;
    label: string;
    currency: CurrencyCode | null;
    phoneNumber: string | null;
    accountHolder: string | null;
    bankName: string | null;
    accountNumber: string | null;
    cci: string | null;
    instructions: string | null;
    isActive: boolean;
  }>,
) {
  const res = await fetch(
    `${API_BASE}/api/admin/gifts/payment-methods/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error actualizando método de pago'),
    );
  }
  return res.json();
}

export async function deleteAdminPaymentMethod(id: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/gifts/payment-methods/${encodeURIComponent(id)}`,
    { method: 'DELETE', headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error eliminando método de pago'),
    );
  }
}

export async function reorderAdminPaymentMethods(
  slug: string,
  orderedIds: string[],
): Promise<AdminGiftPaymentMethod[]> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/gifts/payment-methods/reorder`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ orderedIds }),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error reordenando métodos de pago'),
    );
  }
  return res.json();
}

export async function uploadAdminPaymentMethodQr(
  id: string,
  file: File,
): Promise<{ id: string; qrImageUrl: string }> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(
    `${API_BASE}/api/admin/gifts/payment-methods/${encodeURIComponent(id)}/qr`,
    { method: 'POST', headers: authHeaders(), body: formData },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error subiendo QR'));
  }
  return res.json();
}

export async function deleteAdminPaymentMethodQr(id: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/gifts/payment-methods/${encodeURIComponent(id)}/qr`,
    { method: 'DELETE', headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error eliminando QR'));
  }
}

export async function fetchAdminContributions(
  slug: string,
  filters: {
    status?: ContributionStatus;
    methodType?: PaymentMethodType;
    scope?: 'event' | 'registry';
  } = {},
): Promise<AdminContributionsResponse> {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.methodType) params.set('methodType', filters.methodType);
  if (filters.scope) params.set('scope', filters.scope);
  const query = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/gifts/contributions${query}`,
    { headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error cargando aportes'));
  }
  return res.json();
}

export async function reviewAdminContribution(
  id: string,
  payload: { status: 'APPROVED' | 'REJECTED'; reviewNotes?: string | null },
) {
  const res = await fetch(
    `${API_BASE}/api/admin/gifts/contributions/${encodeURIComponent(id)}/review`,
    {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error revisando aporte'));
  }
  return res.json();
}

export async function fetchAdminContributionReceiptBlob(
  id: string,
): Promise<Blob> {
  const res = await fetch(
    `${API_BASE}/api/admin/gifts/contributions/${encodeURIComponent(id)}/receipt`,
    { headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo abrir el comprobante'),
    );
  }
  return res.blob();
}

export async function deleteAdminContribution(id: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/gifts/contributions/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error eliminando aporte'));
  }
}

export async function downloadAdminContributionsCsv(
  slug: string,
  filters: {
    status?: ContributionStatus;
    methodType?: PaymentMethodType;
    scope?: 'event' | 'registry';
  } = {},
): Promise<void> {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.methodType) params.set('methodType', filters.methodType);
  if (filters.scope) params.set('scope', filters.scope);
  const query = params.toString() ? `?${params.toString()}` : '';

  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/gifts/contributions/export${query}`,
    { headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error exportando CSV'));
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `aportes-regalos-${slug}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ============================================================
// Invitados Personalizados (GuestGroup — Slice 7B)
// ============================================================

export async function fetchAdminGuests(
  slug: string,
): Promise<AdminGuestsResponse> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/guests`,
    { headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error cargando invitados'));
  }
  return res.json();
}

export async function createAdminGuest(
  slug: string,
  payload: {
    groupName: string;
    phone?: string | null;
    maxGuests?: number;
    tableNumber?: string | null;
  },
): Promise<AdminGuestGroupItem> {
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/guests`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error creando invitado'));
  }
  return res.json();
}

export async function updateAdminGuest(
  id: string,
  payload: Partial<{
    groupName: string;
    phone: string | null;
    maxGuests: number;
    tableNumber: string | null;
  }>,
): Promise<AdminGuestGroupItem> {
  const res = await fetch(
    `${API_BASE}/api/admin/guests/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error actualizando invitado'),
    );
  }
  return res.json();
}

export async function regenerateAdminGuestToken(
  id: string,
): Promise<AdminGuestGroupItem> {
  const res = await fetch(
    `${API_BASE}/api/admin/guests/${encodeURIComponent(id)}/regenerate-token`,
    {
      method: 'POST',
      headers: authHeaders(),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'Error regenerando enlace'),
    );
  }
  return res.json();
}

export async function deleteAdminGuest(id: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/admin/guests/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error eliminando invitado'));
  }
}

export interface BulkImportSummary {
  total: number;
  newCount: number;
  duplicateCount: number;
  errorCount: number;
}

export interface BulkImportRowResult<TData = Record<string, unknown>> {
  rowNumber: number;
  status: 'new' | 'duplicate' | 'error';
  message?: string;
  data: TData;
}

export interface BulkImportPreviewResponse<TData = Record<string, unknown>> {
  summary: BulkImportSummary;
  rows: BulkImportRowResult<TData>[];
}

export interface BulkImportCommitResponse {
  importedCount: number;
  skippedDuplicates: number;
  errorCount: number;
  summary: BulkImportSummary;
}

export interface GuestImportRowData {
  groupName: string;
  phone: string | null;
  maxGuests: number;
  tableNumber: string | null;
}

export interface GiftImportRowData {
  title: string;
  description: string | null;
  category: string | null;
  price: string;
  currency: CurrencyCode;
  visibleIn: GiftVisibility;
  allowPartial: boolean;
  minContribution: string | null;
  allowOverfund: boolean;
  isFreeAmount: boolean;
}

async function downloadAuthenticatedFile(url: string, fallbackFilename: string) {
  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error descargando plantilla'));
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/i);
  link.download = match?.[1] || fallbackFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

export function downloadGuestsImportTemplate(
  slug: string,
  format: 'xlsx' | 'csv' = 'xlsx',
) {
  return downloadAuthenticatedFile(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/guests/import/template?format=${format}`,
    `plantilla-invitados.${format}`,
  );
}

export async function previewGuestsImport(
  slug: string,
  file: File,
): Promise<BulkImportPreviewResponse<GuestImportRowData>> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/guests/import/preview`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error analizando archivo'));
  }
  return res.json();
}

export async function commitGuestsImport(
  slug: string,
  file: File,
): Promise<BulkImportCommitResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/guests/import/commit`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error importando invitados'));
  }
  return res.json();
}

export function downloadGiftsImportTemplate(
  slug: string,
  format: 'xlsx' | 'csv' = 'xlsx',
) {
  return downloadAuthenticatedFile(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/gifts/items/import/template?format=${format}`,
    `plantilla-regalos.${format}`,
  );
}

export async function previewGiftsImport(
  slug: string,
  file: File,
): Promise<BulkImportPreviewResponse<GiftImportRowData>> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/gifts/items/import/preview`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error analizando archivo'));
  }
  return res.json();
}

export async function commitGiftsImport(
  slug: string,
  file: File,
): Promise<BulkImportCommitResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(
    `${API_BASE}/api/admin/events/${encodeURIComponent(slug)}/gifts/items/import/commit`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Error importando regalos'));
  }
  return res.json();
}
