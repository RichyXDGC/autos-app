import { createContext, useState, useContext } from "react";

const FavoritosContext = createContext();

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

export const useFavoritos = () => useContext(FavoritosContext);