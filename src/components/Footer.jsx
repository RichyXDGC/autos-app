import { Car, Facebook, Instagram, Twitter } from "lucide-react";

function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-400 mt-20">
      <div className="max-w-7xl mx-auto px-6 py-12 grid md:grid-cols-3 gap-8">
        <div>
          <div className="flex items-center gap-2 text-white font-bold text-lg mb-3">
            <Car size={20} /> AutoMarket
          </div>
          <p className="text-sm">La mejor experiencia para encontrar tu próximo auto.</p>
        </div>
        <div>
          <h4 className="text-white font-semibold mb-3">Enlaces</h4>
          <ul className="space-y-2 text-sm">
            <li>Catálogo</li>
            <li>Contacto</li>
            <li>Sobre nosotros</li>
          </ul>
        </div>
        <div>
          <h4 className="text-white font-semibold mb-3">Síguenos</h4>
          <div className="flex gap-3">
            <Facebook className="hover:text-white cursor-pointer" />
            <Instagram className="hover:text-white cursor-pointer" />
            <Twitter className="hover:text-white cursor-pointer" />
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 text-center text-xs py-4">
        © 2025 AutoMarket. Todos los derechos reservados.
      </div>
    </footer>
  );
}

export default Footer;