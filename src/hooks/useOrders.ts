import { useState, useEffect, useCallback } from 'react';
import { orderService, Order, CustomerInfo, PaymentInfo } from '../services/orderService';
import { CartItem } from '../context/CartContext';

interface UseOrdersReturn {
  orders: Order[];
  loading: boolean;
  error: string | null;
  createOrder: (
    cartItems: CartItem[],
    customerInfo: CustomerInfo,
    paymentInfo: PaymentInfo,
    subtotal: number,
    shipping: number,
    tax: number
  ) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: Order['status'], trackingNumber?: string) => Promise<Order | null>;
  updatePaymentInfo: (orderId: string, paymentInfo: Partial<PaymentInfo>) => Promise<Order | null>;
  getOrderById: (orderId: string) => Order | null;
  getOrdersByCustomer: (email: string) => Order[];
  getRecentOrders: (limit?: number) => Order[];
  getOrdersByStatus: (status: Order['status']) => Order[];
  deleteOrder: (orderId: string) => boolean;
  searchOrders: (query: string) => Order[];
  getOrderStats: () => ReturnType<typeof orderService.getOrderStats>;
  clearAllOrders: () => void;
  exportOrders: () => string;
  importOrders: (ordersJson: string) => boolean;
  refreshOrders: () => void;
}

export const useOrders = (): UseOrdersReturn => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load orders from localStorage
  const loadOrders = useCallback(() => {
    try {
      setLoading(true);
      setError(null);
      const allOrders = orderService.getOrders();
      setOrders(allOrders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load orders on mount
  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // Create new order
  const createOrder = useCallback(async (
    cartItems: CartItem[],
    customerInfo: CustomerInfo,
    paymentInfo: PaymentInfo,
    subtotal: number,
    shipping: number,
    tax: number
  ): Promise<Order> => {
    try {
      setError(null);
      const newOrder = orderService.createOrder(
        cartItems,
        customerInfo,
        paymentInfo,
        subtotal,
        shipping,
        tax
      );
      
      // Refresh orders list
      loadOrders();
      
      return newOrder;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create order';
      setError(errorMessage);
      throw new Error(errorMessage);
    }
  }, [loadOrders]);

  // Update order status
  const updateOrderStatus = useCallback(async (
    orderId: string,
    status: Order['status'],
    trackingNumber?: string
  ): Promise<Order | null> => {
    try {
      setError(null);
      const updatedOrder = orderService.updateOrderStatus(orderId, status, trackingNumber);
      
      if (updatedOrder) {
        // Refresh orders list
        loadOrders();
      }
      
      return updatedOrder;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update order status';
      setError(errorMessage);
      throw new Error(errorMessage);
    }
  }, [loadOrders]);

  // Update payment info
  const updatePaymentInfo = useCallback(async (
    orderId: string,
    paymentInfo: Partial<PaymentInfo>
  ): Promise<Order | null> => {
    try {
      setError(null);
      const updatedOrder = orderService.updatePaymentInfo(orderId, paymentInfo);
      
      if (updatedOrder) {
        // Refresh orders list
        loadOrders();
      }
      
      return updatedOrder;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update payment info';
      setError(errorMessage);
      throw new Error(errorMessage);
    }
  }, [loadOrders]);

  // Get order by ID
  const getOrderById = useCallback((orderId: string): Order | null => {
    return orderService.getOrderById(orderId);
  }, []);

  // Get orders by customer
  const getOrdersByCustomer = useCallback((email: string): Order[] => {
    return orderService.getOrdersByCustomer(email);
  }, []);

  // Get recent orders
  const getRecentOrders = useCallback((limit: number = 10): Order[] => {
    return orderService.getRecentOrders(limit);
  }, []);

  // Get orders by status
  const getOrdersByStatus = useCallback((status: Order['status']): Order[] => {
    return orderService.getOrdersByStatus(status);
  }, []);

  // Delete order
  const deleteOrder = useCallback((orderId: string): boolean => {
    try {
      const success = orderService.deleteOrder(orderId);
      if (success) {
        // Refresh orders list
        loadOrders();
      }
      return success;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete order');
      return false;
    }
  }, [loadOrders]);

  // Search orders
  const searchOrders = useCallback((query: string): Order[] => {
    return orderService.searchOrders(query);
  }, []);

  // Get order statistics
  const getOrderStats = useCallback(() => {
    return orderService.getOrderStats();
  }, []);

  // Clear all orders
  const clearAllOrders = useCallback(() => {
    try {
      orderService.clearAllOrders();
      loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear orders');
    }
  }, [loadOrders]);

  // Export orders
  const exportOrders = useCallback(() => {
    return orderService.exportOrders();
  }, []);

  // Import orders
  const importOrders = useCallback((ordersJson: string): boolean => {
    try {
      const success = orderService.importOrders(ordersJson);
      if (success) {
        loadOrders();
      }
      return success;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import orders');
      return false;
    }
  }, [loadOrders]);

  // Refresh orders
  const refreshOrders = useCallback(() => {
    loadOrders();
  }, [loadOrders]);

  return {
    orders,
    loading,
    error,
    createOrder,
    updateOrderStatus,
    updatePaymentInfo,
    getOrderById,
    getOrdersByCustomer,
    getRecentOrders,
    getOrdersByStatus,
    deleteOrder,
    searchOrders,
    getOrderStats,
    clearAllOrders,
    exportOrders,
    importOrders,
    refreshOrders,
  };
};