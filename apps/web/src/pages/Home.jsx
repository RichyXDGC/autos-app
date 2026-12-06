import { Link } from "react-router-dom";
import { Search, Shield, Sparkles, ArrowRight } from "lucide-react";

function Home() {
  const features = [
    { icon: Search, title: "Búsqueda inteligente", desc: "Encuentra tu auto ideal en segundos." },
    { icon: Shield, title: "Compra segura", desc: "Vehículos verificados y garantizados." },
    { icon: Sparkles, title: "Próximamente IA", desc: "Un agente te recomendará el mejor auto." },
  ];

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-brand-700 text-white">
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_30%_20%,white,transparent_40%)]" />
        <div className="relative max-w-7xl mx-auto px-6 py-24 md:py-32 text-center">
          <span className="inline-block bg-white/10 border border-white/20 text-xs font-medium px-4 py-1 rounded-full mb-6 animate-fade-up">
            Nuevo catálogo 2026
          </span>
          <h1 className="text-4xl md:text-6xl font-extrabold leading-tight animate-fade-up">
            Encuentra tu{" "}
            <span className="bg-gradient-to-r from-brand-300 to-accent-500 bg-clip-text text-transparent">
              auto ideal
            </span>
          </h1>
          <p className="mt-6 text-lg text-slate-300 max-w-2xl mx-auto animate-fade-up">
            Explora cientos de vehículos verificados con la mejor experiencia de compra.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 justify-center animate-fade-up">
            <Link to="/catalogo" className="flex items-center gap-2 bg-accent-500 hover:bg-accent-600 px-6 py-3 rounded-xl font-semibold transition-all shadow-lg shadow-accent-500/30">
              Ver catálogo <ArrowRight size={18} />
            </Link>
            <Link to="/contacto" className="bg-white/10 hover:bg-white/20 border border-white/20 px-6 py-3 rounded-xl font-semibold transition-all">
              Contactar ventas
            </Link>
            <Link to="/nosotros" className="text-brand-300 hover:text-white hover:underline text-sm font-medium">
              Conoce más sobre nosotros →
            </Link>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="max-w-7xl mx-auto px-6 py-20 grid md:grid-cols-3 gap-6">
        {features.map((f, i) => (
          <div key={i} className="bg-white p-8 rounded-2xl border border-slate-200 hover:shadow-xl hover:-translate-y-1 transition-all">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 flex items-center justify-center text-white mb-4">
              <f.icon size={22} />
            </div>
            <h3 className="font-bold text-lg text-slate-900">{f.title}</h3>
            <p className="text-slate-500 text-sm mt-2">{f.desc}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

export default Home;
