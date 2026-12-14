import { Link, NavLink } from "react-router-dom";
import { Car, FileText, LayoutDashboard, ShieldCheck, Tags } from "lucide-react";
import { useAuth } from "../../context/useAuth";

const TABS = [
  {
    to: "/admin",
    label: "Resumen",
    icon: LayoutDashboard,
    roles: ["Administrador", "Vendedor"],
    end: true,
  },
  {
    to: "/admin/vehiculos",
    label: "Vehículos",
    icon: Car,
    roles: ["Administrador", "Vendedor"],
  },
  {
    to: "/admin/marcas",
    label: "Marcas y modelos",
    icon: Tags,
    roles: ["Administrador"],
  },
  {
    to: "/admin/reportes",
    label: "Reportes PDF",
    icon: FileText,
    roles: ["Administrador", "Vendedor"],
  },
  {
    to: "/admin/auditoria",
    label: "Logs de acceso",
    icon: ShieldCheck,
    roles: ["Administrador"],
  },
];

function AdminLayout({ title, description, children, actions }) {
  const { user, hasRole } = useAuth();
  const visibleTabs = TABS.filter((tab) => tab.roles.some((role) => hasRole(role)));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-10">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-100 px-3 py-1 rounded-full mb-2">
            <LayoutDashboard size={14} /> Panel de administración
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">{title}</h1>
          {description && <p className="text-slate-500 mt-1 text-sm">{description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400 mr-1">
            {user?.fullName} · {(user?.roles ?? []).join(", ")}
          </span>
          {actions}
        </div>
      </div>

      <nav className="flex flex-wrap gap-2 mb-8 border-b border-slate-200 pb-3">
        {visibleTabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                isActive
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`
            }
          >
            <tab.icon size={16} /> {tab.label}
          </NavLink>
        ))}
        <Link
          to="/catalogo"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-slate-500 hover:text-brand-600"
        >
          Ver catálogo público
        </Link>
      </nav>

      {children}
    </div>
  );
}

export default AdminLayout;
