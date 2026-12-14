import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleRoute from "./components/RoleRoute";
import Home from "./pages/Home";
import Catalogo from "./pages/Catalogo";
import DetalleAuto from "./pages/DetalleAuto";
import Contacto from "./pages/Contacto";
import Favoritos from "./pages/Favoritos";
import Nosotros from "./pages/Nosotros";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Account from "./pages/Account";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminVehicles from "./pages/admin/AdminVehicles";
import VehicleForm from "./pages/admin/VehicleForm";
import AdminVehicleImages from "./pages/admin/AdminVehicleImages";
import AdminBrands from "./pages/admin/AdminBrands";
import AdminReports from "./pages/admin/AdminReports";
import AdminAudit from "./pages/admin/AdminAudit";
import { FavoritosProvider } from "./context/FavoritosProvider";
import { AuthProvider } from "./context/AuthProvider";
import { useFavoritos } from "./context/useFavoritos";

function Layout() {
  const { favoritos } = useFavoritos();
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar favoritosCount={favoritos.length} />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/catalogo" element={<Catalogo />} />
          <Route path="/auto/:id" element={<DetalleAuto />} />
          <Route path="/favoritos" element={<Favoritos />} />
          <Route path="/contacto" element={<Contacto />} />
          <Route path="/nosotros" element={<Nosotros />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Register />} />
          <Route path="/recuperar-password" element={<ForgotPassword />} />
          <Route path="/restablecer-password" element={<ResetPassword />} />
          <Route
            path="/cuenta"
            element={
              <ProtectedRoute>
                <Account />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <RoleRoute roles={["Administrador", "Vendedor"]}>
                <AdminDashboard />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <RoleRoute roles={["Administrador", "Vendedor"]}>
                <AdminDashboard />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/vehiculos"
            element={
              <RoleRoute roles={["Administrador", "Vendedor"]}>
                <AdminVehicles />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/vehiculos/nuevo"
            element={
              <RoleRoute roles={["Administrador", "Vendedor"]}>
                <VehicleForm />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/vehiculos/:id/editar"
            element={
              <RoleRoute roles={["Administrador", "Vendedor"]}>
                <VehicleForm />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/vehiculos/:id/imagenes"
            element={
              <RoleRoute roles={["Administrador", "Vendedor"]}>
                <AdminVehicleImages />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/marcas"
            element={
              <RoleRoute roles={["Administrador"]}>
                <AdminBrands />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/reportes"
            element={
              <RoleRoute roles={["Administrador", "Vendedor"]}>
                <AdminReports />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/auditoria"
            element={
              <RoleRoute roles={["Administrador"]}>
                <AdminAudit />
              </RoleRoute>
            }
          />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <FavoritosProvider>
      <AuthProvider>
        <BrowserRouter>
          <Layout />
        </BrowserRouter>
      </AuthProvider>
    </FavoritosProvider>
  );
}

export default App;
