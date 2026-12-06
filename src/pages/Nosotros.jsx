import { Link } from "react-router-dom";
import { Users, Target, Rocket, ArrowLeft } from "lucide-react";
 {/* P5 */}
function Nosotros() {
  return (
    <div className="max-w-5xl mx-auto px-6 py-16">
      <Link to="/" className="inline-flex items-center gap-2 text-slate-500 hover:text-brand-600 mb-6">
        <ArrowLeft size={16} /> Volver al inicio
      </Link>

      <h1 className="text-4xl font-extrabold text-slate-900">Sobre nosotros</h1>
      <p className="text-slate-500 mt-3 max-w-2xl">
        AutoMarket nació con la misión de revolucionar la compra de autos en Latinoamérica.
      </p>

      <div className="grid md:grid-cols-3 gap-6 mt-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <Users className="text-brand-600 mb-3" size={28} />
          <h3 className="font-bold text-slate-900">Nuestro equipo</h3>
          <p className="text-sm text-slate-500 mt-2">Profesionales apasionados por el automovilismo.</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <Target className="text-brand-600 mb-3" size={28} />
          <h3 className="font-bold text-slate-900">Nuestra misión</h3>
          <p className="text-sm text-slate-500 mt-2">Hacer simple y seguro comprar un auto.</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <Rocket className="text-brand-600 mb-3" size={28} />
          <h3 className="font-bold text-slate-900">Nuestra visión</h3>
          <p className="text-sm text-slate-500 mt-2">Integrar IA para recomendaciones personalizadas.</p>
        </div>
      </div>
    </div>
  );
}

export default Nosotros;