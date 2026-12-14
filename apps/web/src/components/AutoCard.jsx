import { Link } from "react-router-dom";
import { Heart, Fuel, Calendar, Gauge, ArrowRight, Car, MapPin } from "lucide-react";
import { useFavoritos } from "../context/useFavoritos";
import { formatCurrency, formatNumber, normalizeVehicleCard } from "../lib/vehicleOptions";

function AutoCard({ auto, destacado = false }) {
  const { favoritos, toggleFavorito } = useFavoritos();
  const esFavorito = favoritos.some((a) => a.id === auto.id);
  const card = normalizeVehicleCard(auto);
  const isFeatured = destacado || card.featured;

  return (
    <div className="group bg-white rounded-2xl overflow-hidden border border-slate-200 hover:border-brand-500/50 hover:shadow-2xl hover:shadow-brand-500/10 transition-all duration-300 hover:-translate-y-1">
      <div className="relative overflow-hidden">
        {card.imageUrl ? (
          <img
            src={card.imageUrl}
            alt={`${card.brandName} ${card.modelName}`}
            loading="lazy"
            className="w-full h-52 object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-52 bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center text-slate-400">
            <Car size={44} />
            <span className="text-xs mt-2">Sin imagen</span>
          </div>
        )}
        <button
          onClick={() => toggleFavorito(auto)}
          aria-label={
            esFavorito
              ? `Quitar ${card.brandName} ${card.modelName} de favoritos`
              : `Agregar ${card.brandName} ${card.modelName} a favoritos`
          }
          className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur transition-all ${
            esFavorito
              ? "bg-accent-500 text-white scale-110"
              : "bg-white/90 text-slate-600 hover:bg-accent-500 hover:text-white"
          }`}
        >
          <Heart size={16} fill={esFavorito ? "currentColor" : "none"} />
        </button>

        {isFeatured && (
          <span className="absolute top-3 left-3 z-10 bg-gradient-to-r from-orange-500 to-red-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg">
            🔥 DESTACADO
          </span>
        )}

        {card.bodyTypeLabel && (
          <span className="absolute bottom-3 left-3 bg-white/90 backdrop-blur text-xs font-semibold px-3 py-1 rounded-full text-slate-700">
            {card.bodyTypeLabel}
          </span>
        )}
        {card.conditionLabel && (
          <span className="absolute bottom-3 right-3 bg-slate-900/80 backdrop-blur text-xs font-semibold px-3 py-1 rounded-full text-white">
            {card.conditionLabel}
          </span>
        )}
      </div>

      <div className="p-5">
        <h3 className="font-bold text-lg text-slate-900">
          {card.brandName} {card.modelName}
        </h3>

        <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <Calendar size={14} /> {card.year}
          </span>
          {card.fuelTypeLabel && (
            <span className="flex items-center gap-1">
              <Fuel size={14} /> {card.fuelTypeLabel}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Gauge size={14} /> {formatNumber(card.mileageKm)} km
          </span>
        </div>

        <div className="flex items-center justify-between mt-4">
          <span className="text-2xl font-extrabold text-brand-600">
            {formatCurrency(card.price)}
          </span>
          <Link
            to={`/auto/${card.slug}`}
            className="flex items-center gap-1 bg-slate-900 hover:bg-brand-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-all"
          >
            Ver más <ArrowRight size={14} />
          </Link>
        </div>

        <p className="mt-3 text-xs text-slate-400 flex items-center gap-1">
          <MapPin size={12} /> Bolivia · Moneda BOB
        </p>
      </div>
    </div>
  );
}

export default AutoCard;
