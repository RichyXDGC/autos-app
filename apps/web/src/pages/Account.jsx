import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  UserCircle,
  XCircle,
} from "lucide-react";
import { useAuth } from "../context/useAuth";

const ROLE_STYLES = {
  Administrador: "bg-accent-50 text-accent-700 border-accent-200",
  Vendedor: "bg-brand-50 text-brand-700 border-brand-200",
  Cliente: "bg-slate-100 text-slate-600 border-slate-200",
};

const RBAC_CHECKS = [
  { scope: "client", label: "Área de cliente", detail: "GET /api/users/client" },
  { scope: "commercial", label: "Área comercial", detail: "GET /api/users/commercial" },
  { scope: "admin", label: "Administración", detail: "GET /api/users/admin" },
  { scope: "audit", label: "Auditoría", detail: "GET /api/users/audit" },
];

function formatDate(value) {
  if (!value) {
    return "—";
  }
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function Account() {
  const { user, logout, authFetch } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(user);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(null);
  const [checkResults, setCheckResults] = useState({});
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    authFetch("/auth/me")
      .then((response) => {
        if (active) {
          setProfile(response.user);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [authFetch]);

  const handleCheck = async (scope) => {
    setChecking(scope);
    try {
      const response = await authFetch(`/users/${scope}`);
      setCheckResults((current) => ({
        ...current,
        [scope]: { ok: true, message: response.message },
      }));
    } catch (requestError) {
      setCheckResults((current) => ({
        ...current,
        [scope]: {
          ok: false,
          message: requestError.status === 403 ? "Acceso denegado (403)" : requestError.message,
        },
      }));
    } finally {
      setChecking(null);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate("/", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const current = profile ?? user;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-16">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900">Mi cuenta</h1>
          <p className="text-slate-500 mt-2">Información de tu sesión y permisos de acceso.</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center justify-center gap-2 border border-slate-200 hover:bg-slate-50 disabled:opacity-60 text-slate-700 px-4 py-2.5 rounded-xl font-semibold transition"
        >
          {loggingOut ? <Loader2 size={18} className="animate-spin" /> : <LogOut size={18} />}
          {loggingOut ? "Cerrando…" : "Cerrar sesión"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        {loading && !current ? (
          <div className="flex items-center gap-2 text-slate-500 text-sm">
            <Loader2 size={18} className="animate-spin" /> Cargando perfil…
          </div>
        ) : (
          <>
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 shrink-0 rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 flex items-center justify-center text-white">
                <UserCircle size={30} />
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-slate-900 truncate">
                  {current?.fullName ?? "Usuario"}
                </h2>
                <p className="text-sm text-slate-500 flex items-center gap-1.5 mt-1">
                  <Mail size={14} /> {current?.email}
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {(current?.roles ?? []).map((role) => (
                    <span
                      key={role}
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                        ROLE_STYLES[role] ?? "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {role}
                    </span>
                  ))}
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-green-50 text-green-700 border-green-200">
                    {current?.status ?? "ACTIVE"}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 mt-8">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-400 font-semibold">Último acceso</p>
                <p className="text-sm text-slate-700 mt-1 flex items-center gap-1.5">
                  <Clock size={14} /> {formatDate(current?.lastLoginAt)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-400 font-semibold">Miembro desde</p>
                <p className="text-sm text-slate-700 mt-1 flex items-center gap-1.5">
                  <CalendarDays size={14} /> {formatDate(current?.createdAt)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-400 font-semibold">Permisos</p>
                <p className="text-sm text-slate-700 mt-1 flex items-center gap-1.5">
                  <KeyRound size={14} /> {current?.permissions?.length ?? 0} asignados
                </p>
              </div>
            </div>
          </>
        )}
      </section>

      <section className="mt-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="text-brand-600" size={20} />
          <h2 className="text-lg font-bold text-slate-900">Comprobar permisos</h2>
        </div>
        <p className="text-sm text-slate-500 mt-1 mb-5">
          Estos endpoints están protegidos por rol o permiso. El resultado depende de los roles de tu
          cuenta.
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          {RBAC_CHECKS.map((check) => {
            const result = checkResults[check.scope];
            return (
              <div key={check.scope} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-slate-800">{check.label}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{check.detail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCheck(check.scope)}
                    disabled={checking === check.scope}
                    className="shrink-0 text-xs font-semibold bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white px-3 py-2 rounded-lg transition"
                  >
                    {checking === check.scope ? "Probando…" : "Probar"}
                  </button>
                </div>
                {result && (
                  <p
                    className={`mt-3 text-xs flex items-center gap-1.5 ${
                      result.ok ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {result.ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    {result.message}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default Account;
