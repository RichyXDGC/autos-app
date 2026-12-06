import { Link } from "react-router-dom";
import { Heart, Fuel, Calendar, Gauge, ArrowRight } from "lucide-react";
import { useFavoritos } from "../context/FavoritosContext";


function AutoCard({ auto, /* P1 */ destacado = false }) {
  const { favoritos, toggleFavorito } = useFavoritos();
  const esFavorito = favoritos.some((a) => a.id === auto.id);

  return (
    <div className="group bg-white rounded-2xl overflow-hidden border border-slate-200 hover:border-brand-500/50 hover:shadow-2xl hover:shadow-brand-500/10 transition-all duration-300 hover:-translate-y-1">
      <div className="relative overflow-hidden">
        <img
          src={auto.imagen}
          alt={auto.modelo}
          className="w-full h-52 object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <span className="absolute top-3 left-3 bg-white/90 backdrop-blur text-xs font-semibold px-3 py-1 rounded-full text-slate-700">
          {auto.tipo}
        </span>
        <button
          onClick={() => toggleFavorito(auto)}
          className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur transition-all ${
            esFavorito
              ? "bg-accent-500 text-white scale-110"
              : "bg-white/90 text-slate-600 hover:bg-accent-500 hover:text-white"
          }`}
        >
          <Heart size={16} fill={esFavorito ? "currentColor" : "none"} />
        </button>


        {/* P1 */}
        {destacado && (
          <span className="absolute top-3 left-3 z-10 bg-gradient-to-r from-orange-500 to-red-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg">
            🔥 DESTACADO
            </span>
)}

<span className="absolute bottom-3 left-3 bg-white/90 backdrop-blur text-xs font-semibold px-3 py-1 rounded-full text-slate-700">
  {auto.tipo}
</span>



      </div>

      <div className="p-5">
        <h3 className="font-bold text-lg text-slate-900">
          {auto.marca} {auto.modelo}
        </h3>

        <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-500">
          <span className="flex items-center gap-1"><Calendar size={14} /> {auto.año}</span>
          <span className="flex items-center gap-1"><Fuel size={14} /> {auto.combustible}</span>
          <span className="flex items-center gap-1"><Gauge size={14} /> {auto.km?.toLocaleString() || "0"} km</span>
        </div>

        <div className="flex items-center justify-between mt-4">
          <span className="text-2xl font-extrabold text-brand-600">
            ${auto.precio.toLocaleString()}
          </span>
          <Link
            to={`/auto/${auto.id}`}
            className="flex items-center gap-1 bg-slate-900 hover:bg-brand-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-all"
          >
            Ver más <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default AutoCard;