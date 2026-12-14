import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  Banknote,
  Car,
  Loader2,
  RefreshCw,
  Tags,
  Trash2,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/useAuth";
import { formatCurrency, formatNumber } from "../../lib/vehicleOptions";

const PIE_COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#dc2626", "#7c3aed", "#0891b2"];

function KpiCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 flex items-start gap-4">
      <div className={`p-3 rounded-xl ${accent}`}>
        <Icon size={22} />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="text-2xl font-extrabold text-slate-900 truncate">{value}</p>
      </div>
    </div>
  );
}

function ChartCard({ title, subtitle, children }) {
  return (
    <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
      <div className="mb-4">
        <h2 className="font-bold text-slate-800">{title}</h2>
        {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
      </div>
      <div className="h-72 w-full">{children}</div>
    </section>
  );
}

function EmptyChart({ message }) {
  return (
    <div className="h-full flex items-center justify-center text-sm text-slate-400">{message}</div>
  );
}

function AdminDashboard() {
  const { authFetch } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(() => authFetch("/stats/summary"), [authFetch]);

  useEffect(() => {
    let active = true;
    load()
      .then((response) => {
        if (active) {
          setData(response);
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
  }, [load, refreshKey]);

  const refresh = () => {
    setLoading(true);
    setError("");
    setRefreshKey((current) => current + 1);
  };

  const totals = data?.totals;
  const brands = data?.vehiclesByBrand ?? [];
  const statuses = (data?.vehiclesByStatus ?? []).filter((item) => item.count > 0);
  const daily = data?.accessLast7Days ?? [];
  const events = data?.accessEventsByType ?? [];

  return (
    <AdminLayout
      title="Resumen y gráficos"
      description="Indicadores reales del inventario y de la actividad de accesos registrada en la base de datos."
      actions={
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 disabled:opacity-60 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition"
        >
          <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
          {loading ? "Actualizando…" : "Actualizar datos"}
        </button>
      }
    >
      {error && (
        <div className="mb-5 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="animate-spin text-brand-600" size={28} />
          <p className="text-sm">Cargando estadísticas…</p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 mb-8">
            <KpiCard
              icon={Car}
              label="Vehículos activos"
              value={formatNumber(totals?.activeVehicles ?? 0)}
              accent="bg-brand-50 text-brand-700"
            />
            <KpiCard
              icon={Trash2}
              label="Eliminados lógicamente"
              value={formatNumber(totals?.deletedVehicles ?? 0)}
              accent="bg-red-50 text-red-600"
            />
            <KpiCard
              icon={Banknote}
              label="Valor del inventario activo"
              value={formatCurrency(totals?.inventoryValue ?? 0)}
              accent="bg-green-50 text-green-700"
            />
            <KpiCard
              icon={Tags}
              label="Marcas activas"
              value={formatNumber(totals?.activeBrands ?? 0)}
              accent="bg-amber-50 text-amber-700"
            />
            <KpiCard
              icon={Users}
              label="Usuarios"
              value={formatNumber(totals?.totalUsers ?? 0)}
              accent="bg-violet-50 text-violet-700"
            />
            <KpiCard
              icon={Activity}
              label="Accesos registrados"
              value={formatNumber(totals?.totalAccessEvents ?? 0)}
              accent="bg-slate-100 text-slate-700"
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCard
              title="Vehículos por marca"
              subtitle="Cantidad de vehículos activos agrupados por marca."
            >
              {brands.length === 0 ? (
                <EmptyChart message="Todavía no hay vehículos activos." />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={brands} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="brandName" tick={{ fontSize: 11 }} interval={0} angle={-18} textAnchor="end" height={56} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value) => [formatNumber(value), "Vehículos"]} />
                    <Bar dataKey="count" name="Vehículos" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            <ChartCard
              title="Distribución por estado"
              subtitle="Vehículos activos según su estado actual."
            >
              {statuses.length === 0 ? (
                <EmptyChart message="Sin vehículos para distribuir." />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statuses}
                      dataKey="count"
                      nameKey="label"
                      innerRadius="45%"
                      outerRadius="75%"
                      paddingAngle={2}
                    >
                      {statuses.map((entry, index) => (
                        <Cell key={entry.status} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => [formatNumber(value), "Vehículos"]} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            <ChartCard
              title="Actividad de accesos (7 días)"
              subtitle="Ingresos, salidas y fallos por día."
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="ingresos" name="Ingresos" fill="#16a34a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="salidas" name="Salidas" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="fallos" name="Fallos" fill="#dc2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Eventos de acceso por tipo"
              subtitle="Conteo histórico de eventos registrados."
            >
              {events.length === 0 ? (
                <EmptyChart message="Aún no hay eventos de acceso." />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={events}
                    layout="vertical"
                    margin={{ top: 8, right: 16, left: 24, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={130}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip formatter={(value) => [formatNumber(value), "Eventos"]} />
                    <Bar dataKey="count" name="Eventos" fill="#7c3aed" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
          </div>

          {data?.generatedAt && (
            <p className="mt-6 text-xs text-slate-400">
              Datos actualizados: {new Date(data.generatedAt).toLocaleString("es-BO")}
            </p>
          )}
        </>
      )}
    </AdminLayout>
  );
}

export default AdminDashboard;
