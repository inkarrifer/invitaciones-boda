export type RsvpStatus = 'CONFIRMED' | 'DECLINED';
export type UserRole = 'ADMIN' | 'COUPLE';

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
  coverImageUrl: string | null;
  themePreset: string;
  requiresToken: boolean;
  photos: EventPhoto[];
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
    themePreset: string;
    whatsappNumber: string | null;
    googleSheetId: string | null;
    isActive: boolean;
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
