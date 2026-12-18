import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../services/api';

export interface CartTotals {
  currency: string;
  subtotal: number;
  printing_total: number;
  packaging_total: number;
  discount_total: number;
  shipping_total: number;
  vat_rate: number;
  vat_total: number;
  grand_total: number;
  coupon_code: string | null;
  coupon_error: string | null;
}

export interface CartItemData {
  id: number;
  product_id: number;
  product_slug: string;
  product_name: string;
  product_name_ar?: string;
  product_sku: string;
  product_image: string;
  min_order_qty: number;
  quantity: number;
  selected_color?: string;
  selected_size?: string;
  printing_method?: string;
  print_colors: number;
  print_sides: number;
  packaging_option?: string;
  finishing_option?: string;
  design_id?: number;
  preview_image_url?: string;
  artwork_file_id?: number;
  artwork_filename?: string;
  customization_notes?: string;
  pricing: {
    base_unit_price: number;
    effective_unit_price: number;
    product_subtotal: number;
    printing_total: number;
    artwork_prep_fee: number;
    packaging_total: number;
    finishing_total: number;
    line_total: number;
  };
}

export interface CartState {
  session_id: string;
  items: CartItemData[];
  item_count: number;
  totals: CartTotals;
}

interface CartContextValue {
  cart: CartState | null;
  loading: boolean;
  refreshCart: (opts?: { fulfillment?: string; shippingCode?: string; emirate?: string }) => Promise<void>;
  addToCart: (payload: Record<string, any>) => Promise<CartState>;
  updateItemQuantity: (itemId: number, quantity: number) => Promise<void>;
  removeItem: (itemId: number) => Promise<void>;
  applyCoupon: (code: string | null) => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState<CartState | null>(null);
  const [loading, setLoading] = useState(false);

  const refreshCart = useCallback(
    async (opts?: { fulfillment?: string; shippingCode?: string; emirate?: string }) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (opts?.fulfillment) params.set('fulfillment_type', opts.fulfillment);
        if (opts?.shippingCode) params.set('shipping_method_code', opts.shippingCode);
        if (opts?.emirate) params.set('emirate', opts.emirate);
        const qs = params.toString() ? `?${params.toString()}` : '';
        const data = await apiRequest<CartState>(`/api/cart${qs}`);
        setCart(data);
      } catch {
        // Ignore initial load error when backend is booting
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = async (payload: Record<string, any>) => {
    const data = await apiRequest<CartState>('/api/cart', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setCart(data);
    return data;
  };

  const updateItemQuantity = async (itemId: number, quantity: number) => {
    const data = await apiRequest<CartState>(`/api/cart/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    });
    setCart(data);
  };

  const removeItem = async (itemId: number) => {
    const data = await apiRequest<CartState>(`/api/cart/items/${itemId}`, {
      method: 'DELETE',
    });
    setCart(data);
  };

  const applyCoupon = async (code: string | null) => {
    const data = await apiRequest<CartState>('/api/cart/coupon', {
      method: 'POST',
      body: JSON.stringify({ coupon_code: code }),
    });
    setCart(data);
  };

  return (
    <CartContext.Provider
      value={{ cart, loading, refreshCart, addToCart, updateItemQuantity, removeItem, applyCoupon }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
