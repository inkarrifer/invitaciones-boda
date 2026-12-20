import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardList,
  ExternalLink,
  Gift,
  Images,
  LogOut,
  MailCheck,
  Settings,
  Users,
} from 'lucide-react';
import { AdminLogin } from '../components/admin/AdminLogin';
import { EventSettingsTab } from '../components/admin/EventSettingsTab';
import { GiftsTab } from '../components/admin/GiftsTab';
import { GuestsTab } from '../components/admin/GuestsTab';
import { PhotosTab } from '../components/admin/PhotosTab';
import { RsvpsTab } from '../components/admin/RsvpsTab';
import { UsersTab } from '../components/admin/UsersTab';
import {
  fetchAdminEvent,
  fetchAdminEvents,
  fetchMe,
  getStoredToken,
  setStoredToken,
  type AdminEvent,
  type AdminEventSummary,
  type AuthUser,
} from '../lib/api';

type AdminTab = 'event' | 'photos' | 'guests' | 'gifts' | 'rsvps' | 'users';
const DEFAULT_SLUG = 'boda-civil';
const SELECTED_EVENT_KEY = 'invitaciones_boda_selected_slug';

export function AdminPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [eventsList, setEventsList] = useState<AdminEventSummary[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>(
    () => localStorage.getItem(SELECTED_EVENT_KEY) || DEFAULT_SLUG,
  );
  const [event, setEvent] = useState<AdminEvent | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('event');
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadEventsList = useCallback(async () => {
    try {
      const list = await fetchAdminEvents();
      setEventsList(list);
      if (list.length > 0) {
        setSelectedSlug((prev) => {
          const exists = list.some((item) => item.slug === prev);
          const next = exists ? prev : list[0].slug;
          localStorage.setItem(SELECTED_EVENT_KEY, next);
          return next;
        });
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Error cargando lista de eventos',
      );
    }
  }, []);

  const loadEvent = useCallback(async (slugToLoad: string) => {
    setLoadError(null);
    try {
      const data = await fetchAdminEvent(slugToLoad);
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
      void loadEventsList();
    }
  }, [user, loadEventsList]);

  useEffect(() => {
    if (user && selectedSlug) {
      void loadEvent(selectedSlug);
    }
  }, [user, selectedSlug, loadEvent]);

  function handleSelectEvent(nextSlug: string) {
    setSelectedSlug(nextSlug);
    setEvent(null);
    localStorage.setItem(SELECTED_EVENT_KEY, nextSlug);
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setEvent(null);
    setEventsList([]);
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
      label: 'Fotos y Audio',
      icon: <Images className="h-4 w-4" />,
    },
    {
      id: 'guests',
      label: 'Invitados',
      icon: <MailCheck className="h-4 w-4" />,
    },
    {
      id: 'gifts',
      label: 'Mesa de Regalos',
      icon: <Gift className="h-4 w-4" />,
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
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#8C7250]">
                Panel de Gestión
              </p>
              {event && (
                <span className="rounded-full bg-[#FAF7F2] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-stone-600 ring-1 ring-stone-200">
                  {event.type === 'CIVIL' ? 'Boda Civil' : 'Boda Religiosa'}
                </span>
              )}
            </div>
            <h1 className="font-serif text-2xl text-stone-800">
              {event?.coupleNames || 'Invitaciones Boda'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {eventsList.length > 1 && (
              <select
                value={selectedSlug}
                onChange={(e) => handleSelectEvent(e.target.value)}
                aria-label="Seleccionar evento"
                className="rounded-full border border-stone-200 bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-stone-700 outline-none focus:border-[#B89B72]"
              >
                {eventsList.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.title} ({item.type === 'CIVIL' ? 'Civil' : 'Religiosa'})
                  </option>
                ))}
              </select>
            )}
            <span className="text-stone-500">
              {user.name} ({user.role})
            </span>
            <a
              href={
                !event || event.slug === DEFAULT_SLUG
                  ? '/'
                  : `/e/${encodeURIComponent(event.slug)}`
              }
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
              <EventSettingsTab
                key={event.slug}
                event={event}
                onUpdated={setEvent}
              />
            )}
            {activeTab === 'photos' && (
              <PhotosTab
                key={event.slug}
                event={event}
                onRefresh={() => loadEvent(event.slug)}
              />
            )}
            {activeTab === 'guests' && (
              <GuestsTab key={event.slug} eventSlug={event.slug} />
            )}
            {activeTab === 'gifts' && (
              <GiftsTab
                key={event.slug}
                eventSlug={event.slug}
                userRole={user.role}
              />
            )}
            {activeTab === 'rsvps' && (
              <RsvpsTab
                key={event.slug}
                eventSlug={event.slug}
                userRole={user.role}
              />
            )}
            {activeTab === 'users' && user.role === 'ADMIN' && (
              <UsersTab currentUserId={user.id} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
