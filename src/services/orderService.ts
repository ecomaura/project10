import { CartItem } from '../context/CartContextOptimized';
import { emailNotificationService } from './emailNotificationService';
import { syncService } from './crossBrowserSync';

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  type: 'single' | 'subscription';
}

export interface CustomerInfo {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface PaymentInfo {
  method: 'razorpay' | 'cod';
  paymentId?: string;
  orderId?: string;
  signature?: string;
  status: 'pending' | 'completed' | 'failed';
}

export interface Order {
  id: string;
  customerInfo: CustomerInfo;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  paymentInfo: PaymentInfo;
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  createdAt: string;
  updatedAt: string;
  notes?: string;
  trackingNumber?: string;
}

class OrderService {
  private readonly STORAGE_KEY = 'cafe_at_once_orders';
  private readonly CUSTOMER_KEY = 'cafe_at_once_customer';

  constructor() {
    // Set up cross-browser sync listeners
    this.setupSyncListeners();
  }

  private setupSyncListeners() {
    // Listen for order events from other tabs
    syncService.onOrderCreated((orderData: any) => {
      console.log('Order created in another tab:', orderData);
      // The order should already be in localStorage, but we can trigger a refresh
      this.notifyOrderChange();
    });

    syncService.onOrderUpdated((orderData: any) => {
      console.log('Order updated in another tab:', orderData);
      // Update the local order if it exists
      this.updateOrderFromSync(orderData);
    });

    syncService.onOrderDeleted((data: any) => {
      console.log('Order deleted in another tab:', data);
      // Remove the order from local storage
      this.removeOrderFromSync(data.orderId);
    });

    syncService.onDataCleared(() => {
      console.log('Data cleared in another tab');
      // Clear local orders
      this.clearAllOrders();
    });
  }

  private notifyOrderChange() {
    // Dispatch a custom event to notify components
    window.dispatchEvent(new CustomEvent('ordersChanged'));
  }

  private updateOrderFromSync(orderData: any) {
    const orders = this.getOrders();
    const orderIndex = orders.findIndex(order => order.id === orderData.id);
    
    if (orderIndex !== -1) {
      orders[orderIndex] = { ...orders[orderIndex], ...orderData };
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(orders));
      this.notifyOrderChange();
    }
  }

  private removeOrderFromSync(orderId: string) {
    const orders = this.getOrders();
    const filteredOrders = orders.filter(order => order.id !== orderId);
    
    if (filteredOrders.length !== orders.length) {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(filteredOrders));
      this.notifyOrderChange();
    }
  }

  // Generate unique order ID
  private generateOrderId(): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 15);
    return `order_${timestamp}_${random}`;
  }

  // Get all orders from localStorage
  getOrders(): Order[] {
    try {
      const orders = localStorage.getItem(this.STORAGE_KEY);
      return orders ? JSON.parse(orders) : [];
    } catch (error) {
      console.error('Error reading orders from localStorage:', error);
      return [];
    }
  }

  // Get order by ID
  getOrderById(orderId: string): Order | null {
    const orders = this.getOrders();
    return orders.find(order => order.id === orderId) || null;
  }

  // Create new order
  createOrder(
    cartItems: CartItem[],
    customerInfo: CustomerInfo,
    paymentInfo: PaymentInfo,
    subtotal: number,
    shipping: number,
    tax: number
  ): Order {
    const order: Order = {
      id: this.generateOrderId(),
      customerInfo,
      items: cartItems.map(item => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image,
        type: item.type
      })),
      subtotal,
      shipping,
      tax,
      total: subtotal + shipping + tax,
      paymentInfo,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Save order to localStorage
    const orders = this.getOrders();
    orders.push(order);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(orders));

    // Save customer info for future orders
    this.saveCustomerInfo(customerInfo);

    // Broadcast order creation to other tabs
    syncService.orderCreated(order);

    // Send order notification
    try {
      emailNotificationService.sendOrderNotification({
        orderNumber: order.id,
        customerName: `${customerInfo.firstName} ${customerInfo.lastName}`,
        customerEmail: customerInfo.email,
        customerPhone: customerInfo.phone,
        items: order.items,
        total: order.total,
        paymentMethod: paymentInfo.method,
        shippingAddress: {
          street: customerInfo.address,
          city: customerInfo.city,
          state: customerInfo.state,
          zipCode: customerInfo.zipCode,
          country: customerInfo.country
        }
      });
    } catch (error) {
      console.error('Failed to send order notification:', error);
    }

    console.log('✅ Order created successfully:', order.id);
    this.notifyOrderChange();
    return order;
  }

  // Update order status
  updateOrderStatus(orderId: string, status: Order['status'], trackingNumber?: string): Order | null {
    const orders = this.getOrders();
    const orderIndex = orders.findIndex(order => order.id === orderId);
    
    if (orderIndex === -1) {
      console.error('Order not found:', orderId);
      return null;
    }

    const updatedOrder = {
      ...orders[orderIndex],
      status,
      updatedAt: new Date().toISOString()
    };

    if (trackingNumber) {
      updatedOrder.trackingNumber = trackingNumber;
    }

    orders[orderIndex] = updatedOrder;
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(orders));

    // Broadcast order update to other tabs
    syncService.orderUpdated(updatedOrder);

    console.log(`✅ Order ${orderId} status updated to: ${status}`);
    this.notifyOrderChange();
    return updatedOrder;
  }

  // Update payment info
  updatePaymentInfo(orderId: string, paymentInfo: Partial<PaymentInfo>): Order | null {
    const orders = this.getOrders();
    const orderIndex = orders.findIndex(order => order.id === orderId);
    
    if (orderIndex === -1) {
      console.error('Order not found:', orderId);
      return null;
    }

    const updatedOrder = {
      ...orders[orderIndex],
      paymentInfo: {
        ...orders[orderIndex].paymentInfo,
        ...paymentInfo
      },
      updatedAt: new Date().toISOString()
    };

    orders[orderIndex] = updatedOrder;
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(orders));

    // Broadcast order update to other tabs
    syncService.orderUpdated(updatedOrder);

    console.log(`✅ Payment info updated for order: ${orderId}`);
    this.notifyOrderChange();
    return updatedOrder;
  }

  // Get orders by customer email
  getOrdersByCustomer(email: string): Order[] {
    const orders = this.getOrders();
    return orders.filter(order => order.customerInfo.email === email);
  }

  // Get recent orders (last 10)
  getRecentOrders(limit: number = 10): Order[] {
    const orders = this.getOrders();
    return orders
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  // Get orders by status
  getOrdersByStatus(status: Order['status']): Order[] {
    const orders = this.getOrders();
    return orders.filter(order => order.status === status);
  }

  // Delete order (admin function)
  deleteOrder(orderId: string): boolean {
    const orders = this.getOrders();
    const filteredOrders = orders.filter(order => order.id !== orderId);
    
    if (filteredOrders.length === orders.length) {
      console.error('Order not found for deletion:', orderId);
      return false;
    }

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(filteredOrders));

    // Broadcast order deletion to other tabs
    syncService.orderDeleted(orderId);

    console.log(`✅ Order deleted: ${orderId}`);
    this.notifyOrderChange();
    return true;
  }

  // Save customer info for future orders
  saveCustomerInfo(customerInfo: CustomerInfo): void {
    try {
      localStorage.setItem(this.CUSTOMER_KEY, JSON.stringify(customerInfo));
    } catch (error) {
      console.error('Error saving customer info:', error);
    }
  }

  // Get saved customer info
  getCustomerInfo(): CustomerInfo | null {
    try {
      const customerInfo = localStorage.getItem(this.CUSTOMER_KEY);
      return customerInfo ? JSON.parse(customerInfo) : null;
    } catch (error) {
      console.error('Error reading customer info:', error);
      return null;
    }
  }

  // Clear all orders (for testing)
  clearAllOrders(): void {
    localStorage.removeItem(this.STORAGE_KEY);
    
    // Broadcast data cleared event to other tabs
    syncService.dataCleared();
    
    console.log('✅ All orders cleared');
    this.notifyOrderChange();
  }

  // Export orders as JSON
  exportOrders(): string {
    const orders = this.getOrders();
    return JSON.stringify(orders, null, 2);
  }

  // Import orders from JSON
  importOrders(ordersJson: string): boolean {
    try {
      const orders = JSON.parse(ordersJson);
      if (Array.isArray(orders)) {
        localStorage.setItem(this.STORAGE_KEY, ordersJson);
        
        // Broadcast data change to other tabs
        syncService.dataCleared(); // This will trigger a refresh in other tabs
        
        console.log('✅ Orders imported successfully');
        this.notifyOrderChange();
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error importing orders:', error);
      return false;
    }
  }

  // Get order statistics
  getOrderStats() {
    const orders = this.getOrders();
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, order) => sum + order.total, 0);
    const pendingOrders = orders.filter(order => order.status === 'pending').length;
    const completedOrders = orders.filter(order => order.status === 'delivered').length;

    return {
      totalOrders,
      totalRevenue,
      pendingOrders,
      completedOrders,
      averageOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0
    };
  }

  // Search orders
  searchOrders(query: string): Order[] {
    const orders = this.getOrders();
    const lowercaseQuery = query.toLowerCase();
    
    return orders.filter(order => 
      order.id.toLowerCase().includes(lowercaseQuery) ||
      order.customerInfo.firstName.toLowerCase().includes(lowercaseQuery) ||
      order.customerInfo.lastName.toLowerCase().includes(lowercaseQuery) ||
      order.customerInfo.email.toLowerCase().includes(lowercaseQuery) ||
      order.items.some(item => item.name.toLowerCase().includes(lowercaseQuery))
    );
  }

  // Force refresh orders (useful for admin panel)
  refreshOrders(): void {
    this.notifyOrderChange();
  }

  // Get sync status
  getSyncStatus() {
    return syncService.getStatus();
  }
}

export const orderService = new OrderService();
export default orderService; 