import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardList,
  ExternalLink,
  Images,
  LogOut,
  Settings,
  Users,
} from 'lucide-react';
import { AdminLogin } from '../components/admin/AdminLogin';
import { EventSettingsTab } from '../components/admin/EventSettingsTab';
import { PhotosTab } from '../components/admin/PhotosTab';
import { RsvpsTab } from '../components/admin/RsvpsTab';
import { UsersTab } from '../components/admin/UsersTab';
import {
  fetchAdminEvent,
  fetchMe,
  getStoredToken,
  setStoredToken,
  type AdminEvent,
  type AuthUser,
} from '../lib/api';

type AdminTab = 'event' | 'photos' | 'rsvps' | 'users';
const DEFAULT_SLUG = 'boda-civil';

export function AdminPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [event, setEvent] = useState<AdminEvent | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('event');
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadEvent = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await fetchAdminEvent(DEFAULT_SLUG);
      setEvent(data);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Error cargando el evento',
      );
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }

    fetchMe()
      .then((me) => setUser(me))
      .catch(() => setStoredToken(null))
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    if (user) {
      void loadEvent();
    }
  }, [user, loadEvent]);

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setEvent(null);
  }

  if (checkingAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FAF7F2] text-sm text-stone-500">
        Verificando sesión...
      </main>
    );
  }

  if (!user) {
    return <AdminLogin onSuccess={setUser} />;
  }

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'event',
      label: 'Evento y Diseño',
      icon: <Settings className="h-4 w-4" />,
    },
    {
      id: 'photos',
      label: 'Fotos',
      icon: <Images className="h-4 w-4" />,
    },
    {
      id: 'rsvps',
      label: 'Confirmados',
      icon: <ClipboardList className="h-4 w-4" />,
    },
    ...(user.role === 'ADMIN'
      ? [
          {
            id: 'users' as const,
            label: 'Usuarios',
            icon: <Users className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-16">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#8C7250]">
              Panel de Gestión
            </p>
            <h1 className="font-serif text-2xl text-stone-800">
              {event?.coupleNames || 'Invitaciones Boda'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="text-stone-500">
              {user.name} ({user.role})
            </span>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 px-3.5 py-1.5 font-medium text-stone-700 hover:bg-[#FAF7F2]"
            >
              <span>Ver invitación</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-200 px-3.5 py-1.5 font-medium text-stone-600 hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-5xl gap-2 overflow-x-auto px-6 pb-3">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap transition ${
                activeTab === tab.id
                  ? 'bg-stone-800 text-stone-50'
                  : 'text-stone-600 hover:bg-[#FAF7F2]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6 pt-8">
        {loadError && (
          <p className="mb-6 rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-600">
            {loadError}
          </p>
        )}

        {!event ? (
          <p className="text-sm text-stone-500">Cargando configuración...</p>
        ) : (
          <>
            {activeTab === 'event' && (
              <EventSettingsTab event={event} onUpdated={setEvent} />
            )}
            {activeTab === 'photos' && (
              <PhotosTab event={event} onRefresh={loadEvent} />
            )}
            {activeTab === 'rsvps' && <RsvpsTab eventSlug={event.slug} />}
            {activeTab === 'users' && user.role === 'ADMIN' && (
              <UsersTab currentUserId={user.id} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
