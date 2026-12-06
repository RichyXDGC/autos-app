import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import Catalogo from "./pages/Catalogo";
import DetalleAuto from "./pages/DetalleAuto";
import Contacto from "./pages/Contacto";
import Favoritos from "./pages/Favoritos";
import Nosotros from "./pages/Nosotros";
import { FavoritosProvider } from "./context/FavoritosProvider";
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
          <Route path="/nosotros" element={<Nosotros/>} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <FavoritosProvider>
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    </FavoritosProvider>
  );
}

export default App;