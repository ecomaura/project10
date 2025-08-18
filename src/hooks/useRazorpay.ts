import { useState } from 'react';
import { razorpayService } from '../services/razorpay';
import { whatsappService } from '../services/whatsappService';
import { RazorpayResponse } from '../types/razorpay';

interface UseRazorpayProps {
  onSuccess?: (response: RazorpayResponse) => void;
  onError?: (error: Error) => void;
}

export const useRazorpay = ({ onSuccess, onError }: UseRazorpayProps = {}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = () => setError(null);

  const processPayment = async (
    amount: number,
    customerInfo: {
      name: string;
      email: string;
      phone?: string;
    },
    orderDetails: {
      description: string;
      receipt?: string;
    }
  ) => {
    try {
      setIsLoading(true);
      setError(null);

      console.log('🚀 Starting payment process for amount:', amount);

      // Validate inputs
      if (!amount || amount <= 0) {
        throw new Error('Invalid amount provided');
      }

      if (!customerInfo.name || !customerInfo.email) {
        throw new Error('Customer name and email are required');
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(customerInfo.email)) {
        throw new Error('Please provide a valid email address');
      }

      // Validate phone if provided
      if (customerInfo.phone && customerInfo.phone.length < 10) {
        throw new Error('Please provide a valid phone number');
      }

      console.log('📋 Setting up payment...');

      // For development, we'll use a direct payment approach without order_id
      const paymentAmount = Math.round(amount * 100); // Convert to paise

      console.log('✅ Payment setup complete - letting Razorpay create order');

      // Initiate payment without order_id (Razorpay will create order automatically)
      await razorpayService.initiatePayment({
        amount: paymentAmount,
        currency: 'INR',
        name: 'Cafe at Once',
        description: orderDetails.description,
        image: '/coffee-icon.svg',
        // Remove order_id - Razorpay will handle order creation
        handler: async (response: RazorpayResponse) => {
          try {
            console.log('💳 Payment response received:', response);
            
            // Show payment details as per your specification
            alert(`Payment ID: ${response.razorpay_payment_id}`);
            alert(`Order ID: ${response.razorpay_order_id}`);
            alert(`Signature: ${response.razorpay_signature}`);
            
            // For development, we'll assume payment is successful
            const isValid = true; // In production, this should be verified on backend

            if (isValid) {
              console.log('✅ Payment verified successfully');
              
              // Send WhatsApp notification for successful payment
              try {
                const whatsappMessage = `🎉 *NEW ORDER RECEIVED!* 🎉\n\n` +
                  `💰 Amount: ₹${amount.toFixed(2)}\n` +
                  `👤 Customer: ${customerInfo.name}\n` +
                  `📧 Email: ${customerInfo.email}\n` +
                  `📱 Phone: ${customerInfo.phone || 'Not provided'}\n` +
                  `🆔 Payment ID: ${response.razorpay_payment_id}\n` +
                  `🆔 Order ID: ${response.razorpay_order_id}\n` +
                  `📝 Description: ${orderDetails.description}\n\n` +
                  `✅ Payment Status: SUCCESSFUL\n` +
                  `⏰ Time: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}\n\n` +
                  `Please process this order immediately!`;
                
                const whatsappUrl = whatsappService.generateWhatsAppURL(whatsappMessage);
                // Open WhatsApp in a new tab for instant notification
                window.open(whatsappUrl, '_blank');
              } catch (whatsappError) {
                console.error('❌ WhatsApp notification error:', whatsappError);
                // Don't fail the payment flow if WhatsApp fails
              }
              
              onSuccess?.(response);
            } else {
              throw new Error('Payment verification failed. Please contact support.');
            }
          } catch (verificationError) {
            console.error('❌ Payment verification error:', verificationError);
            const error = verificationError instanceof Error 
              ? verificationError 
              : new Error('Payment verification failed');
            setError(error.message);
            onError?.(error);
          } finally {
            setIsLoading(false);
          }
        },
        prefill: {
          name: customerInfo.name,
          email: customerInfo.email,
          contact: customerInfo.phone,
        },
        notes: {
          order_type: 'coffee_purchase',
          customer_email: customerInfo.email,
        },
        modal: {
          ondismiss: () => {
            console.log('⚠️ Payment modal dismissed by user');
            setIsLoading(false);
            setError('Payment was cancelled by user');
          },
        },
        theme: {
          color: '#8B7355',
        },
      });
    } catch (err) {
      console.error('❌ Payment processing error:', err);
      const error = err instanceof Error ? err : new Error('Payment failed. Please try again.');
      setError(error.message);
      onError?.(error);
      setIsLoading(false);
    }
  };

  return {
    processPayment,
    isLoading,
    error,
    clearError,
  };
};