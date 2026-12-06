import { useState } from "react";
import { FavoritosContext } from "./useFavoritos";

export function FavoritosProvider({ children }) {
  const [favoritos, setFavoritos] = useState([]);

  const toggleFavorito = (auto) => {
    setFavoritos((prev) => {
      const existe = prev.find((a) => a.id === auto.id);
      return existe ? prev.filter((a) => a.id !== auto.id) : [...prev, auto];
    });
  };

  return (
    <FavoritosContext.Provider value={{ favoritos, toggleFavorito }}>
      {children}
    </FavoritosContext.Provider>
  );
}
