import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Car,
  DoorOpen,
  Fuel,
  Gauge,
  Heart,
  Loader2,
  MessageCircle,
  Palette,
  Phone,
  Settings2,
  Users,
  Zap,
} from "lucide-react";
import { useFavoritos } from "../context/useFavoritos";
import { apiRequest } from "../lib/api";
import {
  BODY_TYPES,
  CONDITIONS,
  FUEL_TYPES,
  TRANSMISSIONS,
  formatCurrency,
  formatNumber,
  labelOf,
} from "../lib/vehicleOptions";

function SpecItem({ icon: Icon, label, value }) {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 text-center">
      <Icon className="mx-auto text-brand-600" size={20} />
      <p className="text-xs text-slate-500 mt-1">{label}</p>
      <p className="font-semibold text-slate-900 text-sm">{value}</p>
    </div>
  );
}

function DetalleAuto() {
  const { id: identifier } = useParams();
  const { favoritos, toggleFavorito } = useFavoritos();
  const [result, setResult] = useState({ identifier: null, loading: true, vehicle: null, error: "" });
  const [selectedImage, setSelectedImage] = useState(null);

  // La carga se deriva del identificador solicitado: al navegar a otro auto el
  // estado anterior deja de ser válido y se muestra el indicador de carga.
  const loading = result.identifier !== identifier || result.loading;
  const vehicle = result.identifier === identifier ? result.vehicle : null;
  const error = result.identifier === identifier ? result.error : "";

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    apiRequest(`/catalog/vehicles/${encodeURIComponent(identifier)}`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (active) {
          setResult({ identifier, loading: false, vehicle: response, error: "" });
          setSelectedImage(response?.images?.[0]?.url ?? response?.primaryImage?.url ?? null);
        }
      })
      .catch((requestError) => {
        if (active && requestError?.name !== "AbortError") {
          setResult({
            identifier,
            loading: false,
            vehicle: null,
            error: requestError.status === 404 ? "not-found" : requestError.message,
          });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [identifier]);

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="animate-spin text-brand-600" size={24} /> Cargando vehículo…
      </div>
    );
  }

  if (!vehicle) {
    return (
      <div className="text-center py-32 px-6">
        <h2 className="text-2xl font-bold text-slate-900">
          {error === "not-found" ? "Auto no encontrado" : "No se pudo cargar el vehículo"}
        </h2>
        <p className="text-slate-500 mt-2">
          {error === "not-found"
            ? "El vehículo no existe, no está disponible o fue retirado del catálogo."
            : error}
        </p>
        <Link to="/catalogo" className="text-brand-600 mt-4 inline-block hover:underline">
          ← Volver al catálogo
        </Link>
      </div>
    );
  }

  const images = vehicle.images ?? [];
  const esFavorito = favoritos.some((item) => item.id === vehicle.id);
  const title = `${vehicle.brand?.name ?? ""} ${vehicle.model?.name ?? ""}`.trim();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-10">
      <Link
        to="/catalogo"
        className="inline-flex items-center gap-2 text-slate-500 hover:text-brand-600 mb-6"
      >
        <ArrowLeft size={16} /> Volver al catálogo
      </Link>

      <div className="grid lg:grid-cols-2 gap-8 lg:gap-10">
        <div>
          <div className="rounded-2xl overflow-hidden shadow-xl bg-slate-100 aspect-[4/3]">
            {selectedImage ? (
              <img src={selectedImage} alt={title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                <Car size={64} />
                <span className="text-sm mt-2">Sin imágenes disponibles</span>
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2">
              {images.map((image) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setSelectedImage(image.url)}
                  className={`rounded-lg overflow-hidden border-2 aspect-square transition ${
                    selectedImage === image.url
                      ? "border-brand-500"
                      : "border-transparent hover:border-slate-300"
                  }`}
                  aria-label={image.altText || "Ver imagen"}
                >
                  <img src={image.url} alt={image.altText || title} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            {vehicle.brand?.name && (
              <span className="inline-block bg-brand-50 text-brand-700 text-xs font-semibold px-3 py-1 rounded-full">
                {vehicle.brand.name}
              </span>
            )}
            <span className="inline-block bg-slate-100 text-slate-600 text-xs font-semibold px-3 py-1 rounded-full">
              {labelOf(BODY_TYPES, vehicle.bodyType)}
            </span>
            <span className="inline-block bg-slate-100 text-slate-600 text-xs font-semibold px-3 py-1 rounded-full">
              {labelOf(CONDITIONS, vehicle.condition)}
            </span>
            {vehicle.featured && (
              <span className="inline-block bg-orange-50 text-orange-700 text-xs font-semibold px-3 py-1 rounded-full">
                Destacado
              </span>
            )}
          </div>

          <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mt-3">{title}</h1>
          <p className="text-slate-500 mt-3 whitespace-pre-line">
            {vehicle.description || "Este vehículo aún no tiene descripción."}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-6">
            <SpecItem icon={Calendar} label="Año" value={vehicle.year} />
            <SpecItem icon={Fuel} label="Combustible" value={labelOf(FUEL_TYPES, vehicle.fuelType)} />
            <SpecItem
              icon={Gauge}
              label="Kilometraje"
              value={`${formatNumber(vehicle.mileageKm)} km`}
            />
            <SpecItem
              icon={Settings2}
              label="Transmisión"
              value={labelOf(TRANSMISSIONS, vehicle.transmission)}
            />
            <SpecItem icon={DoorOpen} label="Puertas" value={vehicle.doors} />
            <SpecItem icon={Users} label="Asientos" value={vehicle.seats} />
            <SpecItem icon={Palette} label="Color" value={vehicle.color} />
            <SpecItem
              icon={Zap}
              label="Potencia"
              value={vehicle.powerHp ? `${vehicle.powerHp} HP` : null}
            />
            <SpecItem
              icon={Car}
              label="Cilindraje"
              value={
                vehicle.engineDisplacementCc ? `${vehicle.engineDisplacementCc} cc` : null
              }
            />
          </div>

          <div className="mt-8 flex items-end justify-between gap-4 bg-gradient-to-r from-brand-600 to-accent-500 text-white rounded-2xl p-6 shadow-xl">
            <div>
              <p className="text-sm opacity-80">Precio</p>
              <p className="text-3xl sm:text-4xl font-extrabold">
                {formatCurrency(vehicle.price)}
              </p>
              <p className="text-xs opacity-80 mt-1">Moneda: {vehicle.currency ?? "BOB"}</p>
            </div>
            <button
              type="button"
              onClick={() => toggleFavorito(vehicle)}
              aria-label={esFavorito ? "Quitar de favoritos" : "Agregar a favoritos"}
              className={`p-3 rounded-xl transition-all ${
                esFavorito ? "bg-white text-accent-500" : "bg-white/20 hover:bg-white/30"
              }`}
            >
              <Heart fill={esFavorito ? "currentColor" : "none"} />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mt-6">
            <button
              type="button"
              className="flex-1 flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl font-semibold transition"
            >
              <Phone size={18} /> Llamar
            </button>
            <button
              type="button"
              className="flex-1 flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white py-3 rounded-xl font-semibold transition"
            >
              <MessageCircle size={18} /> WhatsApp
            </button>
          </div>

          <p className="mt-4 text-xs text-slate-400">
            {formatNumber(vehicle.viewCount)} visualizaciones · Publicado{" "}
            {vehicle.publishedAt
              ? new Intl.DateTimeFormat("es-BO", { dateStyle: "medium" }).format(
                  new Date(vehicle.publishedAt),
                )
              : "recientemente"}
          </p>
        </div>
      </div>
    </div>
  );
}

export default DetalleAuto;
