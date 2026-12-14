import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertCircle,
  Car,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/useAuth";
import {
  SORT_OPTIONS,
  STATUS_STYLES,
  VEHICLE_STATUSES,
  formatCurrency,
  formatNumber,
  labelOf,
} from "../../lib/vehicleOptions";

const PAGE_SIZE = 20;

const controlClass =
  "px-3 py-2 border border-slate-200 rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500";

function AdminVehicles() {
  const { authFetch, hasRole } = useAuth();
  const location = useLocation();
  const isAdmin = hasRole("Administrador");

  const [filters, setFilters] = useState({
    search: "",
    status: "",
    brandId: "",
    sort: "newest",
    includeDeleted: false,
  });
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [data, setData] = useState({ items: [], pagination: null });
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice ?? "");
  const [actionId, setActionId] = useState(null);

  useEffect(() => {
    let active = true;
    authFetch("/brands")
      .then((response) => {
        if (active) {
          setBrands(response?.items ?? []);
        }
      })
      .catch(() => {
        if (active) {
          setBrands([]);
        }
      });
    return () => {
      active = false;
    };
  }, [authFetch]);

  useEffect(() => {
    let active = true;

    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", String(PAGE_SIZE));
      params.set("sort", filters.sort);
      if (filters.search) params.set("search", filters.search);
      if (filters.status) params.set("status", filters.status);
      if (filters.brandId) params.set("brandId", filters.brandId);
      if (filters.includeDeleted) params.set("includeDeleted", "true");

      authFetch(`/vehicles?${params.toString()}`)
        .then((response) => {
          if (active) {
            setData(response ?? { items: [], pagination: null });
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
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [authFetch, filters, page, refreshKey]);

  const updateFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setPage(1);
  };

  const handleDelete = async (vehicle) => {
    const label = `${vehicle.brand?.name ?? ""} ${vehicle.model?.name ?? ""}`.trim();
    if (!window.confirm(`¿Eliminar lógicamente el vehículo "${label}"? Podrás restaurarlo.`)) {
      return;
    }
    setActionId(vehicle.id);
    setNotice("");
    try {
      await authFetch(`/vehicles/${vehicle.id}`, { method: "DELETE" });
      setNotice('Vehículo eliminado correctamente. Usa "Ver eliminados" para restaurarlo.');
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActionId(null);
    }
  };

  const handleRestore = async (vehicle) => {
    setActionId(vehicle.id);
    setNotice("");
    try {
      await authFetch(`/vehicles/${vehicle.id}/restore`, { method: "POST" });
      setNotice("Vehículo restaurado correctamente.");
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActionId(null);
    }
  };

  const pagination = data.pagination;

  return (
    <AdminLayout
      title="Gestión de vehículos"
      description="Registra, edita, publica y administra el inventario. La eliminación es lógica y restaurable."
      actions={
        <Link
          to="/admin/vehiculos/nuevo"
          className="inline-flex items-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition"
        >
          <Plus size={18} /> Registrar vehículo
        </Link>
      }
    >
      {notice && (
        <div className="mb-5 flex items-start gap-2 text-sm text-green-700 bg-green-50 border border-green-200 px-4 py-3 rounded-xl">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="mb-5 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 shadow-sm">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative sm:col-span-2">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={filters.search}
              onChange={(event) => updateFilter("search", event.target.value)}
              placeholder="Buscar por marca, modelo, VIN…"
              className={`${controlClass} w-full pl-10`}
            />
          </div>

          <select
            value={filters.status}
            onChange={(event) => updateFilter("status", event.target.value)}
            className={controlClass}
            aria-label="Estado"
          >
            <option value="">Todos los estados</option>
            {VEHICLE_STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>

          <select
            value={filters.brandId}
            onChange={(event) => updateFilter("brandId", event.target.value)}
            className={controlClass}
            aria-label="Marca"
          >
            <option value="">Todas las marcas</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>

          <select
            value={filters.sort}
            onChange={(event) => updateFilter("sort", event.target.value)}
            className={controlClass}
            aria-label="Orden"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <label className="mt-3 inline-flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={filters.includeDeleted}
            onChange={(event) => updateFilter("includeDeleted", event.target.checked)}
            className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          Ver eliminados
        </label>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="text-left font-semibold px-4 py-3">Vehículo</th>
                <th className="text-left font-semibold px-4 py-3">Año</th>
                <th className="text-left font-semibold px-4 py-3">Precio</th>
                <th className="text-left font-semibold px-4 py-3">Estado</th>
                <th className="text-left font-semibold px-4 py-3">Km</th>
                <th className="text-right font-semibold px-4 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    <Loader2 className="animate-spin inline" size={20} /> Cargando vehículos…
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    No hay vehículos con esos filtros.
                  </td>
                </tr>
              ) : (
                data.items.map((vehicle) => (
                  <tr
                    key={vehicle.id}
                    className={vehicle.deletedAt ? "bg-slate-50/70 text-slate-400" : ""}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-[220px]">
                        <div className="h-12 w-16 rounded-lg bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center text-slate-300">
                          {vehicle.primaryImage?.url ? (
                            <img
                              src={vehicle.primaryImage.url}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Car size={20} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 truncate">
                            {vehicle.brand?.name} {vehicle.model?.name}
                          </p>
                          <p className="text-xs text-slate-400 truncate">
                            {vehicle.bodyType} · {vehicle.fuelType}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{vehicle.year}</td>
                    <td className="px-4 py-3 font-semibold text-slate-700">
                      {formatCurrency(vehicle.price)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full border ${
                          STATUS_STYLES[vehicle.status] ?? STATUS_STYLES.DRAFT
                        }`}
                      >
                        {labelOf(VEHICLE_STATUSES, vehicle.status)}
                      </span>
                      {vehicle.deletedAt && (
                        <span className="ml-1 inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200">
                          Eliminado
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{formatNumber(vehicle.mileageKm)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/auto/${vehicle.slug}`}
                          className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                          title="Ver en catálogo"
                        >
                          <Car size={16} />
                        </Link>
                        {!vehicle.deletedAt && (
                          <>
                            <Link
                              to={`/admin/vehiculos/${vehicle.id}/editar`}
                              className="p-2 rounded-lg text-brand-600 hover:bg-brand-50"
                              title="Editar"
                            >
                              <Pencil size={16} />
                            </Link>
                            <Link
                              to={`/admin/vehiculos/${vehicle.id}/imagenes`}
                              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                              title="Imágenes"
                            >
                              <ImageIcon size={16} />
                            </Link>
                          </>
                        )}
                        {isAdmin && !vehicle.deletedAt && (
                          <button
                            type="button"
                            onClick={() => handleDelete(vehicle)}
                            disabled={actionId === vehicle.id}
                            className="p-2 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-50"
                            title="Eliminar (lógico)"
                          >
                            {actionId === vehicle.id ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <Trash2 size={16} />
                            )}
                          </button>
                        )}
                        {isAdmin && vehicle.deletedAt && (
                          <button
                            type="button"
                            onClick={() => handleRestore(vehicle)}
                            disabled={actionId === vehicle.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-green-700 bg-green-50 hover:bg-green-100 text-xs font-semibold disabled:opacity-50"
                          >
                            {actionId === vehicle.id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <RefreshCw size={14} />
                            )}
                            Restaurar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-sm">
            <span className="text-slate-500">
              {pagination.total} vehículos · página {pagination.page} de {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={pagination.page <= 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={!pagination.hasNextPage}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-50"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

export default AdminVehicles;
