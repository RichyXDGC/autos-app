import { Link } from "react-router-dom";
import { HeartOff } from "lucide-react";
import { useFavoritos } from "../context/FavoritosContext";
import AutoCard from "../components/AutoCard";

function Favoritos() {
  const { favoritos } = useFavoritos();

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-2">Mis favoritos ❤️</h1>
      <p className="text-slate-500 mb-8">{favoritos.length} auto(s) guardado(s)</p>

      {favoritos.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-300">
          <HeartOff className="mx-auto text-slate-300" size={48} />
          <p className="mt-4 text-slate-500">Aún no tienes autos favoritos.</p>
          <Link to="/catalogo" className="inline-block mt-4 bg-brand-600 hover:bg-brand-700 text-white px-6 py-2.5 rounded-lg font-medium transition">
            Explorar catálogo
          </Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {favoritos.map((auto) => <AutoCard key={auto.id} auto={auto} />)}
        </div>
      )}
    </div>
  );
}

export default Favoritos;