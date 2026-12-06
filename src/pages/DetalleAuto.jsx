import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Heart, Fuel, Calendar, Gauge, Phone, MessageCircle } from "lucide-react";
import { autos } from "../data/autos";
import { useFavoritos } from "../context/FavoritosContext";

function DetalleAuto() {
  const { id } = useParams();
  const auto = autos.find((a) => a.id === Number(id));
  const { favoritos, toggleFavorito } = useFavoritos();

  if (!auto) {
    return (
      <div className="text-center py-32">
        <h2 className="text-2xl font-bold text-slate-900">Auto no encontrado</h2>
        <Link to="/catalogo" className="text-brand-600 mt-4 inline-block hover:underline">
          ← Volver al catálogo
        </Link>
      </div>
    );
  }

  const esFavorito = favoritos.some((a) => a.id === auto.id);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <Link to="/catalogo" className="inline-flex items-center gap-2 text-slate-500 hover:text-brand-600 mb-6">
        <ArrowLeft size={16} /> Volver al catálogo
      </Link>

      <div className="grid lg:grid-cols-2 gap-10">
        <div className="rounded-2xl overflow-hidden shadow-xl">
          <img src={auto.imagen} alt={auto.modelo} className="w-full h-full object-cover" />
        </div>

        <div>
          <span className="inline-block bg-brand-50 text-brand-700 text-xs font-semibold px-3 py-1 rounded-full">
            {auto.tipo}
          </span>
          <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mt-3">
            {auto.marca} {auto.modelo}
          </h1>
          <p className="text-slate-500 mt-3">{auto.descripcion}</p>

          <div className="grid grid-cols-3 gap-4 mt-6">
            <div className="bg-white border border-slate-200 rounded-xl p-4 text-center">
              <Calendar className="mx-auto text-brand-600" size={20} />
              <p className="text-xs text-slate-500 mt-1">Año</p>
              <p className="font-semibold text-slate-900">{auto.año}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 text-center">
              <Fuel className="mx-auto text-brand-600" size={20} />
              <p className="text-xs text-slate-500 mt-1">Combustible</p>
              <p className="font-semibold text-slate-900">{auto.combustible}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 text-center">
              <Gauge className="mx-auto text-brand-600" size={20} />
              <p className="text-xs text-slate-500 mt-1">Km</p>
              <p className="font-semibold text-slate-900">{auto.km?.toLocaleString() || 0}</p>
            </div>
          </div>

          <div className="mt-8 flex items-end justify-between bg-gradient-to-r from-brand-600 to-accent-500 text-white rounded-2xl p-6 shadow-xl">
            <div>
              <p className="text-sm opacity-80">Precio</p>
              <p className="text-4xl font-extrabold">${auto.precio.toLocaleString()}</p>
            </div>
            <button
              onClick={() => toggleFavorito(auto)}
              className={`p-3 rounded-xl transition-all ${
                esFavorito ? "bg-white text-accent-500" : "bg-white/20 hover:bg-white/30"
              }`}
            >
              <Heart fill={esFavorito ? "currentColor" : "none"} />
            </button>
          </div>

          <div className="flex gap-3 mt-6">
            <button className="flex-1 flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl font-semibold transition">
              <Phone size={18} /> Llamar
            </button>
            <button className="flex-1 flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white py-3 rounded-xl font-semibold transition">
              <MessageCircle size={18} /> WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DetalleAuto;