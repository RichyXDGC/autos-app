import { useEffect, useState } from "react";
import { Filter, Loader2, Search, X } from "lucide-react";
import AutoCard from "../components/AutoCard";
import SkeletonCard from "../components/SkeletonCard";
import { apiRequest } from "../lib/api";
import { BODY_TYPES, FUEL_TYPES, SORT_OPTIONS } from "../lib/vehicleOptions";

const EMPTY_FILTERS = {
  search: "",
  brandId: "",
  modelId: "",
  bodyType: "",
  fuelType: "",
  minPrice: "",
  maxPrice: "",
  yearFrom: "",
  yearTo: "",
  sort: "newest",
};

const PAGE_SIZE = 12;

const inputClass =
  "w-full px-3 py-2.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition text-sm";

function Catalogo() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], pagination: null });
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/catalog/filters")
      .then((response) => {
        if (active) {
          setBrands(response?.brands ?? []);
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
  }, []);

  useEffect(() => {
    if (!filters.brandId) {
      return undefined;
    }
    let active = true;
    apiRequest(`/catalog/models?brandId=${encodeURIComponent(filters.brandId)}`)
      .then((response) => {
        if (active) {
          setModels(response ?? []);
        }
      })
      .catch(() => {
        if (active) {
          setModels([]);
        }
      });
    return () => {
      active = false;
    };
  }, [filters.brandId]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", String(PAGE_SIZE));
      for (const [key, value] of Object.entries(filters)) {
        if (value !== "" && value !== undefined && value !== null) {
          params.set(key, String(value));
        }
      }

      apiRequest(`/catalog/vehicles?${params.toString()}`, { signal: controller.signal })
        .then((response) => {
          if (active) {
            setData(response ?? { items: [], pagination: null });
            setError("");
          }
        })
        .catch((requestError) => {
          if (active && requestError?.name !== "AbortError") {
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
      controller.abort();
    };
  }, [filters, page]);

  const updateFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setPage(1);
  };

  const handleBrandChange = (value) => {
    setFilters((current) => ({ ...current, brandId: value, modelId: "" }));
    setModels([]);
    setPage(1);
  };

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setModels([]);
    setPage(1);
  };

  const pagination = data.pagination;
  const hasActiveFilters = Object.entries(filters).some(
    ([key, value]) => key !== "sort" && value !== "",
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 md:py-12">
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900">Catálogo de autos</h1>
        <p className="text-slate-500 mt-1">
          {pagination ? `${pagination.total} vehículos disponibles` : "Cargando catálogo…"}
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-8 shadow-sm">
        <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-slate-700">
          <Filter size={16} className="text-brand-600" /> Filtros
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600"
            >
              <X size={14} /> Limpiar
            </button>
          )}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              placeholder="Buscar por marca, modelo, color…"
              value={filters.search}
              onChange={(event) => updateFilter("search", event.target.value)}
              className={`${inputClass} pl-10`}
            />
          </div>

          <select
            value={filters.brandId}
            onChange={(event) => handleBrandChange(event.target.value)}
            className={inputClass}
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
            value={filters.modelId}
            onChange={(event) => updateFilter("modelId", event.target.value)}
            className={inputClass}
            aria-label="Modelo"
            disabled={!filters.brandId}
          >
            <option value="">Todos los modelos</option>
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.name}
              </option>
            ))}
          </select>

          <select
            value={filters.bodyType}
            onChange={(event) => updateFilter("bodyType", event.target.value)}
            className={inputClass}
            aria-label="Tipo de vehículo"
          >
            <option value="">Todos los tipos</option>
            {BODY_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>

          <select
            value={filters.fuelType}
            onChange={(event) => updateFilter("fuelType", event.target.value)}
            className={inputClass}
            aria-label="Combustible"
          >
            <option value="">Todos los combustibles</option>
            {FUEL_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="0"
            placeholder="Precio mínimo (Bs)"
            value={filters.minPrice}
            onChange={(event) => updateFilter("minPrice", event.target.value)}
            className={inputClass}
            aria-label="Precio mínimo"
          />

          <input
            type="number"
            min="0"
            placeholder="Precio máximo (Bs)"
            value={filters.maxPrice}
            onChange={(event) => updateFilter("maxPrice", event.target.value)}
            className={inputClass}
            aria-label="Precio máximo"
          />

          <input
            type="number"
            min="1950"
            placeholder="Año desde"
            value={filters.yearFrom}
            onChange={(event) => updateFilter("yearFrom", event.target.value)}
            className={inputClass}
            aria-label="Año desde"
          />

          <input
            type="number"
            min="1950"
            placeholder="Año hasta"
            value={filters.yearTo}
            onChange={(event) => updateFilter("yearTo", event.target.value)}
            className={inputClass}
            aria-label="Año hasta"
          />

          <select
            value={filters.sort}
            onChange={(event) => updateFilter("sort", event.target.value)}
            className={inputClass}
            aria-label="Orden"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="mb-6 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-300">
          <p className="text-slate-400 text-lg">No encontramos autos con esos filtros 🔍</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 text-sm font-semibold text-brand-600 hover:underline"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {data.items.map((auto) => (
              <AutoCard key={auto.id} auto={auto} />
            ))}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={pagination.page <= 1}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-50"
              >
                Anterior
              </button>
              <span className="text-sm text-slate-500">
                Página {pagination.page} de {pagination.totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={!pagination.hasNextPage}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-50"
              >
                Siguiente
              </button>
            </div>
          )}
        </>
      )}

      {loading && page > 1 && (
        <div className="mt-4 flex justify-center text-slate-400">
          <Loader2 size={20} className="animate-spin" />
        </div>
      )}
    </div>
  );
}

export default Catalogo;
