import { useState } from 'react';
import { Lock } from 'lucide-react';
import { loginAdmin, setStoredToken, type AuthUser } from '../../lib/api';

interface AdminLoginProps {
  onSuccess: (user: AuthUser) => void;
}

export function AdminLogin({ onSuccess }: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await loginAdmin(email, password);
      setStoredToken(res.accessToken);
      onSuccess(res.user);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-5 rounded-3xl border border-stone-200 bg-white p-8 shadow-sm"
      >
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FAF7F2] text-[#8C7250]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-3 font-serif text-3xl text-stone-800">
            Panel de Gestión
          </h1>
          <p className="mt-1 text-xs text-stone-500">
            Inicia sesión para editar la invitación y ver confirmados
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-600">
            Correo electrónico
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@invitaciones.local"
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-4 py-2.5 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-600">
            Contraseña
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-4 py-2.5 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
          />
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full cursor-pointer rounded-full bg-stone-800 px-6 py-3 text-sm font-medium text-stone-50 transition hover:bg-stone-700 disabled:opacity-60"
        >
          {loading ? 'Ingresando...' : 'Ingresar'}
        </button>
      </form>
    </main>
  );
}
