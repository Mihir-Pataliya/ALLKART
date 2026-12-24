import { createContext, useContext, useState } from "react";
import useLocalStorage from "../hooks/useLocalStorage";

const MarketplaceContext = createContext(null);

export function MarketplaceProvider({ children }) {
  const [token, setToken] = useLocalStorage("allkart-token", null);
  const [cart, setCart] = useLocalStorage("allkart-cart", []);
  const [wishlist, setWishlist] = useLocalStorage("allkart-wishlist", []);
  const [user, setUser] = useState(null);

  return (
    <MarketplaceContext.Provider value={{ token, setToken, cart, setCart, wishlist, setWishlist, user, setUser }}>
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const context = useContext(MarketplaceContext);
  if (!context) throw new Error("useMarketplace must be used within MarketplaceProvider.");
  return context;
}
