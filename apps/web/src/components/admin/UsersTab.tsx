import { useEffect, useState } from 'react';
import { KeyRound, UserPlus } from 'lucide-react';
import {
  createUser,
  fetchUsers,
  updateUser,
  type AuthUser,
  type UserRole,
} from '../../lib/api';

interface UsersTabProps {
  currentUserId: string;
}

export function UsersTab({ currentUserId }: UsersTabProps) {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('COUPLE');
  const [creating, setCreating] = useState(false);

  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  async function loadUsers() {
    setLoading(true);
    setError(null);
    try {
      setUsers(await fetchUsers());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error cargando usuarios',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      await createUser({ name, email, password, role });
      setName('');
      setEmail('');
      setPassword('');
      setRole('COUPLE');
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando usuario');
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleActive(user: AuthUser) {
    setError(null);
    try {
      await updateUser(user.id, { isActive: !user.isActive });
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error actualizando usuario',
      );
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetUserId || !newPassword) return;
    setError(null);
    try {
      await updateUser(resetUserId, { password: newPassword });
      setResetUserId(null);
      setNewPassword('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error cambiando contraseña',
      );
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-600">
          {error}
        </p>
      )}

      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <h2 className="font-serif text-2xl text-stone-800">
          Nuevo Usuario de Acceso
        </h2>
        <p className="text-xs text-stone-500">
          Crea cuentas con rol <strong>Novios (COUPLE)</strong> para que editen su invitación sin acceso a gestión de usuarios.
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600">
              Nombre
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Ana & Luis"
              className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600">
              Correo electrónico
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="novios@correo.com"
              className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600">
              Contraseña inicial
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600">
              Rol
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
            >
              <option value="COUPLE">Novios (COUPLE)</option>
              <option value="ADMIN">Administrador (ADMIN)</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-800 px-5 py-2.5 text-xs font-medium text-stone-50 transition hover:bg-stone-700 disabled:opacity-60"
        >
          <UserPlus className="h-4 w-4" />
          <span>{creating ? 'Creando...' : 'Crear usuario'}</span>
        </button>
      </form>

      <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="mb-4 font-serif text-2xl text-stone-800">
          Usuarios Registrados
        </h2>

        {loading ? (
          <p className="text-xs text-stone-400">Cargando...</p>
        ) : (
          <div className="divide-y divide-stone-100">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-stone-800">
                    {u.name}{' '}
                    <span className="ml-1.5 rounded-full bg-[#FAF7F2] px-2 py-0.5 text-[11px] font-normal text-[#8C7250]">
                      {u.role}
                    </span>
                  </p>
                  <p className="text-xs text-stone-500">{u.email}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setResetUserId(resetUserId === u.id ? null : u.id);
                      setNewPassword('');
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-stone-200 px-3 py-1 text-xs text-stone-600 hover:bg-[#FAF7F2]"
                  >
                    <KeyRound className="h-3 w-3" />
                    <span>Clave</span>
                  </button>

                  {u.id !== currentUserId && (
                    <button
                      type="button"
                      onClick={() => handleToggleActive(u)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium ${
                        u.isActive
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-stone-100 text-stone-500 hover:bg-stone-200'
                      }`}
                    >
                      {u.isActive ? 'Activo' : 'Inactivo'}
                    </button>
                  )}
                </div>

                {resetUserId === u.id && (
                  <form
                    onSubmit={handleResetPassword}
                    className="mt-2 flex w-full gap-2 pt-1"
                  >
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nueva contraseña (mín. 6 caracteres)"
                      className="flex-1 rounded-xl border border-stone-200 px-3 py-1.5 text-xs outline-none focus:border-[#B89B72]"
                    />
                    <button
                      type="submit"
                      className="cursor-pointer rounded-full bg-stone-800 px-4 py-1.5 text-xs text-white"
                    >
                      Guardar
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
