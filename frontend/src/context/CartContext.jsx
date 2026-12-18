import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

// Reads a persisted cart array safely from localStorage for the given acco...
function readStoredCart(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Manages account-scoped cart items, drawer visibility, and order totals.
export function CartProvider({ children }) {
  const { user, loading } = useAuth();
  const storageKey = user ? `meditrack_cart_user_${user.userId}` : 'meditrack_cart_guest';
  const hydratedKeyRef = useRef(null);

  const [items, setItems] = useState([]);

  // Hydrate the active account's cart whenever auth finishes loading or the user changes
  useEffect(() => {
    if (loading) return;
    hydratedKeyRef.current = storageKey;
    setItems(readStoredCart(storageKey));
  }, [loading, storageKey]);

  // Persist cart changes only for the already-hydrated account key
  useEffect(() => {
    if (loading || hydratedKeyRef.current !== storageKey) return;
    localStorage.setItem(storageKey, JSON.stringify(items));
  }, [items, loading, storageKey]);

  // Adds a pharmacy offer to the cart (capped by available stock) and opens...
  const addItem = (offer) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.inventoryId === offer.inventoryId);
      if (existing) {
        const nextQty = Math.min(offer.stockQuantity, existing.quantity + 1);
        return prev.map((i) =>
          i.inventoryId === offer.inventoryId ? { ...i, quantity: nextQty } : i
        );
      }
      return [
        ...prev,
        {
          inventoryId: offer.inventoryId,
          vendorId: offer.vendorId,
          brandName: offer.brandName,
          genericName: offer.genericName,
          dosageStrength: offer.dosageStrength,
          therapeuticCategory: offer.therapeuticCategory || '',
          pharmacyName: offer.pharmacyName,
          batchNo: offer.batchNo,
          expiryDate: offer.expiryDate,
          unitPrice: offer.unitPrice,
          stockQuantity: offer.stockQuantity,
          quantity: 1,
        },
      ];
    });
  };

  // Updates the quantity of an existing cart line, or removes it when nextQt...
  const updateQuantity = (inventoryId, nextQty) => {
    if (nextQty <= 0) {
      removeItem(inventoryId);
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.inventoryId === inventoryId
          ? { ...i, quantity: Math.min(i.stockQuantity, nextQty) }
          : i
      )
    );
  };

  // Removes a single offer from the cart by inventoryId.
  const removeItem = (inventoryId) => {
    setItems((prev) => prev.filter((i) => i.inventoryId !== inventoryId));
  };

  // Empties all items from the cart (typically after successful checkout).
  const clearCart = () => setItems([]);

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalAmount = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        totalCount,
        totalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

// Hook to access cart items and actions inside CartProvider.
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return ctx;
}
