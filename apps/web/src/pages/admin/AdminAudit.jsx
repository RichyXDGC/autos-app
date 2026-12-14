import { useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/useAuth";
import { formatDate } from "../../lib/vehicleOptions";

const PAGE_SIZE = 20;

const controlClass =
  "px-3 py-2 border border-slate-200 rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500";

const EVENT_OPTIONS = [
  { value: "LOGIN_SUCCESS", label: "Ingreso exitoso" },
  { value: "LOGIN_FAILED", label: "Ingreso fallido" },
  { value: "LOGOUT", label: "Salida" },
  { value: "CAPTCHA_FAILED", label: "CAPTCHA fallido" },
  { value: "ACCOUNT_LOCKED", label: "Cuenta bloqueada" },
  { value: "ACCOUNT_UNLOCKED", label: "Cuenta desbloqueada" },
  { value: "PASSWORD_RESET_REQUEST", label: "Recuperación solicitada" },
  { value: "PASSWORD_RESET_SUCCESS", label: "Contraseña restablecida" },
];

const BADGE_STYLES = {
  LOGIN_SUCCESS: "bg-green-50 text-green-700 border-green-200",
  LOGOUT: "bg-blue-50 text-blue-700 border-blue-200",
  LOGIN_FAILED: "bg-red-50 text-red-700 border-red-200",
  CAPTCHA_FAILED: "bg-orange-50 text-orange-700 border-orange-200",
  ACCOUNT_LOCKED: "bg-amber-50 text-amber-700 border-amber-200",
  ACCOUNT_UNLOCKED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PASSWORD_RESET_REQUEST: "bg-violet-50 text-violet-700 border-violet-200",
  PASSWORD_RESET_SUCCESS: "bg-violet-50 text-violet-700 border-violet-200",
};

function EventBadge({ event, label }) {
  const style = BADGE_STYLES[event] ?? "bg-slate-100 text-slate-600 border-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}
    >
      {label ?? event}
    </span>
  );
}

function UserCell({ item }) {
  const name = item.user?.fullName;
  const email = item.user?.email;
  if (!name && !email) {
    return <span className="text-slate-400">—</span>;
  }
  return (
    <div className="min-w-0">
      {name && <p className="font-semibold text-slate-800 truncate">{name}</p>}
      {email && <p className="text-xs text-slate-500 truncate">{email}</p>}
    </div>
  );
}

function AdminAudit() {
  const { authFetch } = useAuth();

  const [form, setForm] = useState({ event: "", email: "" });
  const [applied, setApplied] = useState({ event: "", email: "" });
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [data, setData] = useState({ items: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", String(PAGE_SIZE));
      if (applied.event) params.set("event", applied.event);
      if (applied.email) params.set("email", applied.email.trim());

      authFetch(`/audit/logs?${params.toString()}`)
        .then((response) => {
          if (active) {
            setData({
              items: response?.items ?? [],
              pagination: response?.pagination ?? null,
            });
            setError("");
          }
        })
        .catch((requestError) => {
          if (active) {
            setError(requestError.message);
            setData({ items: [], pagination: null });
          }
        })
        .finally(() => {
          if (active) {
            setLoading(false);
          }
        });
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [authFetch, applied, page, refreshKey]);

  const submitFilters = (event) => {
    event.preventDefault();
    setPage(1);
    setApplied({ event: form.event, email: form.email });
  };

  const clearFilters = () => {
    setForm({ event: "", email: "" });
    setApplied({ event: "", email: "" });
    setPage(1);
  };

  const pagination = data.pagination;
  const items = data.items;

  return (
    <AdminLayout
      title="Logs de acceso"
      description="Auditoría unificada de ingresos, salidas, fallos, bloqueos y eventos de seguridad."
      actions={
        <button
          type="button"
          onClick={() => setRefreshKey((current) => current + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold transition disabled:opacity-60"
        >
          <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
          Recargar
        </button>
      }
    >
      <form
        onSubmit={submitFilters}
        className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 mb-5 flex flex-wrap items-end gap-3"
      >
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="audit-event">
            Evento
          </label>
          <select
            id="audit-event"
            value={form.event}
            onChange={(event) => setForm((current) => ({ ...current, event: event.target.value }))}
            className={controlClass}
          >
            <option value="">Todos los eventos</option>
            {EVENT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="audit-email">
            Usuario o correo
          </label>
          <input
            id="audit-email"
            type="email"
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            placeholder="cliente@automarket.bo"
            className={`${controlClass} w-full`}
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition"
          >
            <Search size={16} /> Filtrar
          </button>
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold transition"
          >
            Limpiar
          </button>
        </div>
      </form>

      {error && (
        <div className="mb-5 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-slate-100">
          <h2 className="font-bold text-slate-800 flex items-center gap-2">
            <ShieldCheck size={18} className="text-brand-600" /> Registro de accesos
          </h2>
          <span className="text-xs text-slate-400">
            {pagination ? `${pagination.total} registro(s)` : "—"}
          </span>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="animate-spin text-brand-600" size={26} />
            <p className="text-sm">Cargando registros…</p>
          </div>
        ) : items.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-400">
            No hay registros que coincidan con los filtros.
          </p>
        ) : (
          <>
            {/* Vista de tabla en pantallas medianas y grandes */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Usuario / Correo</th>
                    <th className="px-4 py-3 font-semibold">Evento</th>
                    <th className="px-4 py-3 font-semibold">IP</th>
                    <th className="px-4 py-3 font-semibold">Navegador / SO</th>
                    <th className="px-4 py-3 font-semibold">Fecha y hora</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={`${item.source}-${item.id}`} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 max-w-[220px]">
                        <UserCell item={item} />
                      </td>
                      <td className="px-4 py-3">
                        <EventBadge event={item.event} label={item.label} />
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {item.ip ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {[item.browser, item.os].filter(Boolean).join(" · ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {formatDate(item.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Vista de tarjetas en móvil */}
            <ul className="md:hidden divide-y divide-slate-100">
              {items.map((item) => (
                <li key={`${item.source}-${item.id}`} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <UserCell item={item} />
                    <EventBadge event={item.event} label={item.label} />
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-slate-400">IP</dt>
                      <dd className="text-slate-700">{item.ip ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Navegador / SO</dt>
                      <dd className="text-slate-700">
                        {[item.browser, item.os].filter(Boolean).join(" · ") || "—"}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-slate-400">Fecha y hora</dt>
                      <dd className="text-slate-700">{formatDate(item.createdAt)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          </>
        )}

        {pagination && pagination.total > 0 && (
          <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-slate-100">
            <p className="text-xs text-slate-400">
              Página {pagination.page} de {pagination.totalPages} · {pagination.total} registro(s)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={pagination.page <= 1 || loading}
                className="inline-flex items-center gap-1 border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold"
              >
                <ChevronLeft size={14} /> Anterior
              </button>
              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={!pagination.hasNextPage || loading}
                className="inline-flex items-center gap-1 border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold"
              >
                Siguiente <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>
    </AdminLayout>
  );
}

export default AdminAudit;
