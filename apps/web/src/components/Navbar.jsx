import { Link, NavLink, useNavigate } from "react-router-dom";
import { Car, Heart, LayoutDashboard, LogIn, LogOut, Menu, UserCircle, UserPlus, X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../context/useAuth";

function Navbar({ favoritosCount }) {
  const [open, setOpen] = useState(false);
  const { user, status, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const canManage = hasRole("Administrador") || hasRole("Vendedor");

  const linkClass = ({ isActive }) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition-all ${
      isActive
        ? "bg-brand-600 text-white shadow-md shadow-brand-600/30"
        : "text-slate-300 hover:text-white hover:bg-white/10"
    }`;

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate("/", { replace: true });
  };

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

          <span className="w-px h-6 bg-white/15 mx-1" />

          {status === "authenticated" ? (
            <>
              {canManage && (
                <NavLink to="/admin/vehiculos" className={linkClass}>
                  <span className="flex items-center gap-1.5">
                    <LayoutDashboard size={16} /> Administración
                  </span>
                </NavLink>
              )}
              <NavLink to="/cuenta" className={linkClass}>
                <span className="flex items-center gap-1.5">
                  <UserCircle size={16} />
                  {user?.firstName || "Mi cuenta"}
                </span>
              </NavLink>
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
              >
                <LogOut size={18} />
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={linkClass}>
                <span className="flex items-center gap-1.5">
                  <LogIn size={16} /> Iniciar sesión
                </span>
              </NavLink>
              <Link
                to="/registro"
                className="flex items-center gap-1.5 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 text-white px-4 py-2 rounded-lg text-sm font-semibold transition"
              >
                <UserPlus size={16} /> Crear cuenta
              </Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="md:hidden text-white"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
        >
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
          <div className="border-t border-white/10 pt-2 mt-1 flex flex-col gap-2">
            {status === "authenticated" ? (
              <>
                {canManage && (
                  <NavLink
                    to="/admin/vehiculos"
                    className={linkClass}
                    onClick={() => setOpen(false)}
                  >
                    <span className="flex items-center gap-1.5">
                      <LayoutDashboard size={16} /> Administración
                    </span>
                  </NavLink>
                )}
                <NavLink to="/cuenta" className={linkClass} onClick={() => setOpen(false)}>
                  <span className="flex items-center gap-1.5">
                    <UserCircle size={16} /> {user?.firstName || "Mi cuenta"}
                  </span>
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 text-left px-4 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-white/10 transition"
                >
                  <LogOut size={16} /> Cerrar sesión
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={linkClass} onClick={() => setOpen(false)}>
                  <span className="flex items-center gap-1.5">
                    <LogIn size={16} /> Iniciar sesión
                  </span>
                </NavLink>
                <Link
                  to="/registro"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-brand-600 to-accent-500 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                >
                  <UserPlus size={16} /> Crear cuenta
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;
