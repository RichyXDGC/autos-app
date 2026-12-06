import { useState, useEffect, useMemo } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import AutoCard from "../components/AutoCard";
import SkeletonCard from "../components/SkeletonCard";
import { autos } from "../data/autos";

function Catalogo() {
  const [listaAutos, setListaAutos] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [tipo, setTipo] = useState("Todos");
  const [orden, setOrden] = useState("relevancia");
  const [cargando, setCargando] = useState(true);




  /* P4 */ 
  useEffect(() => {
    setCargando(true);
    const timer = setTimeout(() => {
      setListaAutos(autos);
      setCargando(false);
    }, 900);
    return () => clearTimeout(timer);
  }, []);   /* P4 */ 



  

  const filtrados = useMemo(() => {
    let resultado = listaAutos.filter((a) => {
      const coincideBusqueda = `${a.marca} ${a.modelo}`.toLowerCase().includes(busqueda.toLowerCase());
      const coincideTipo = tipo === "Todos" || a.tipo === tipo;
      return coincideBusqueda && coincideTipo;
    });

    if (orden === "precio-asc") resultado = [...resultado].sort((a, b) => a.precio - b.precio);
    if (orden === "precio-desc") resultado = [...resultado].sort((a, b) => b.precio - a.precio);
    if (orden === "año") resultado = [...resultado].sort((a, b) => b.año - a.año);

    return resultado;
  }, [listaAutos, busqueda, tipo, orden]);

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900">Catálogo de autos</h1>
        <p className="text-slate-500 mt-1">{filtrados.length} vehículos disponibles</p>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-8 flex flex-col md:flex-row gap-3 shadow-sm">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            placeholder="Buscar por marca o modelo..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition"
          />
        </div>

        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          className="px-4 py-2.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          <option>Todos</option>
          <option>Sedán</option>
          <option>Eléctrico</option>
          <option>Pickup</option>
        </select>

        <select
          value={orden}
          onChange={(e) => setOrden(e.target.value)}
          className="px-4 py-2.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          <option value="relevancia">Relevancia</option>
          <option value="precio-asc">Precio: menor a mayor</option>
          <option value="precio-desc">Precio: mayor a menor</option>
          <option value="año">Más nuevos</option>
        </select>
      </div>

      {/* Grid */}
      {cargando ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : filtrados.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-slate-400 text-lg">No encontramos autos con esos filtros 🔍</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filtrados.map((auto) => (
            <AutoCard 
              key={auto.id} 
              auto={auto} 


              /* P1 */
              destacado={auto.precio > 30000 }/>
          ))}
        </div>
      )}
    </div>
  );
}

export default Catalogo;