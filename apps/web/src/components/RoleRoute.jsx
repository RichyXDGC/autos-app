import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../context/useAuth";

/**
 * Protege rutas por sesión y, opcionalmente, por rol. El backend vuelve a
 * comprobar roles/permisos: esto solo mejora la experiencia de navegación.
 */
function RoleRoute({ roles, children }) {
  const { status, hasRole } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="animate-spin text-brand-600" size={28} />
        <p className="text-sm">Comprobando tu sesión…</p>
      </div>
    );
  }

  if (status !== "authenticated") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (roles?.length && !roles.some((role) => hasRole(role))) {
    return <Navigate to="/cuenta" replace />;
  }

  return children;
}

export default RoleRoute;
