import { Link, NavLink } from "react-router-dom";
import { Car, Heart, Menu, X } from "lucide-react";
import { useState } from "react";

function Navbar({ favoritosCount }) {
  const [open, setOpen] = useState(false);

  const linkClass = ({ isActive }) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition-all ${
      isActive
        ? "bg-brand-600 text-white shadow-md shadow-brand-600/30"
        : "text-slate-300 hover:text-white hover:bg-white/10"
    }`;

  return (
    <header className="sticky top-0 z-50 backdrop-blur-lg bg-slate-900/90 border-b border-white/10">
      <nav className="max-w-7xl mx-auto flex items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-2 text-white font-bold text-xl">
          <div className="bg-gradient-to-br from-brand-500 to-accent-500 p-2 rounded-xl">
            <Car size={22} />
          </div>
          <span className="bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
            AutoMarket
          </span>
        </Link>

        {/* Desktop */}
        <div className="hidden md:flex items-center gap-2">
          <NavLink to="/" className={linkClass} end>Inicio</NavLink>
          <NavLink to="/catalogo" className={linkClass}>Catálogo</NavLink>
          <NavLink to="/contacto" className={linkClass}>Contacto</NavLink>
          <NavLink to="/nosotros" className={linkClass}>Nosotros</NavLink>
          <NavLink to="/favoritos" className={linkClass}>

            <span className="flex items-center gap-1">
              <Heart size={16} /> Favoritos
              {favoritosCount > 0 && (
                <span className="ml-1 bg-accent-500 text-white text-xs rounded-full px-2 py-0.5">
                  {favoritosCount}
                </span>
              )}
            </span>
          </NavLink>
        </div>

        {/* Mobile toggle */}
        <button onClick={() => setOpen(!open)} className="md:hidden text-white">
          {open ? <X /> : <Menu />}
        </button>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div className="md:hidden flex flex-col gap-2 px-6 pb-4">
          <NavLink to="/" className={linkClass} end onClick={() => setOpen(false)}>Inicio</NavLink>
          <NavLink to="/catalogo" className={linkClass} onClick={() => setOpen(false)}>Catálogo</NavLink>
          <NavLink to="/contacto" className={linkClass} onClick={() => setOpen(false)}>Contacto</NavLink>
          <NavLink to="/nosotros" className={linkClass} onClick={() => setOpen(false)}>Nosotros</NavLink>
          <NavLink to="/favoritos" className={linkClass} onClick={() => setOpen(false)}>
            Favoritos ({favoritosCount})
          </NavLink>
        </div>
      )}
    </header>
  );
}

export default Navbar;