
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import useCartStore from '../../store/cartStore.js';
import useOrderStore from '../../store/orderStore.js';
import { useAuth } from '../../context/authContext.jsx';

import Skeleton from '../../components/ui/Skeleton/Skeleton.jsx';
import CheckoutForm from './CheckoutForm.jsx';
import OrderSummary from './OrderSummary.jsx';
import OnlinePayment from '../../components/OnlinePayment/OnlinePayment.jsx';

import './Checkout.css';

export default function Checkout() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const { cart, loading: cartLoading, fetchCart, clearCart } = useCartStore();
  const { createOrder } = useOrderStore();

  const [form, setForm] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    address: user?.address?.address || '',
    city: user?.address?.city || '',
    postalCode: user?.address?.postalCode || '',
    country: user?.address?.country || 'India',
    paymentMethod: 'COD',
  });

  const [submitting, setSubmitting] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState(null);

  // Shipping configuration
  const shippingFeeConfig = import.meta.env.VITE_SHIPPING_FEE ?? '30';
  const shippingFee = /^\d+(?:\.\d{1,2})?$/.test(shippingFeeConfig)
    ? Number(shippingFeeConfig)
    : null;

  const pricingReady = shippingFee !== null;

  // Fetch cart
  useEffect(() => {
    fetchCart().finally(() => setInitialLoad(false));
  }, [fetchCart]);

  // Redirect when cart is empty
  useEffect(() => {
    if (!initialLoad && !cartLoading && !orderPlaced &&
        (!cart || cart.items?.length === 0)) {
      toast.error('Your cart is empty');
      navigate('/cart');
    }
  }, [initialLoad, cartLoading, cart, orderPlaced, navigate]);

  // Cart pricing
  const originalTotal = cart?.totalPrice || 0;
  const discountedTotal = cart?.totalDiscountPrice || cart?.totalPrice || 0;
  const discountAmount = originalTotal - discountedTotal;

  const handleChange = (e) => {
    setForm(prev => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  // Validate checkout form
  const validateForm = () => {
    if (!pricingReady) {
      toast.error('Set a valid VITE_SHIPPING_FEE in the client environment');
      return false;
    }

    const requiredFields = [
      form.fullName,
      form.phone,
      form.address,
      form.city,
      form.postalCode,
    ];

    if (requiredFields.some(value => !value.trim())) {
      toast.error('Please fill all required fields');
      return false;
    }

    return true;
  };

  // Prepare order payload
  const getOrderData = () => ({
    items: cart.items.map(item => ({
      product: item.product._id,
      quantity: item.quantity,
    })),
    shippingAddress: {
      name: form.fullName.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      city: form.city,
      postalCode: form.postalCode,
      country: form.country,
    },
    paymentMethod: form.paymentMethod,
  });

  // Handle COD order success
  const handleOrderSuccess = () => {
    setOrderPlaced(true);
    clearCart();
    navigate('/orders');
  };

  // Handle online payment success
  const handlePaymentSuccess = () => {
    handleOrderSuccess();
    toast.success('Payment successful! Order placed.');
  };

  const handlePaymentFailure = (message) => {
    toast.error(message || 'Payment failed. Please try again.');
    setCreatedOrderId(null);
  };

  // Create order
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submitting || !validateForm()) return;

    setSubmitting(true);

    try {
      const result = await createOrder(getOrderData());

      if (!result.success) {
        toast.error(result.message || 'Failed to create order');
        return;
      }

      if (form.paymentMethod === 'COD') {
        handleOrderSuccess();
        toast.success('Order placed successfully!');
        return;
      }

      if (result.data?._id) {
        setCreatedOrderId(result.data._id);
      } else {
        toast.error('Failed to create order for payment');
      }
    } catch (error) {
      console.error(error);
      toast.error('Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  if (cartLoading) {
    return (
      <div className="checkout-page__loading-container">
        <Skeleton variant="circle" width="56px" height="56px" aria-label="Loading checkout" />
        <Skeleton variant="text" width="200px" />
        <Skeleton variant="text" width="160px" />
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <h1>Checkout</h1>

      <div className="checkout-page__container">
        <CheckoutForm
          form={form}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
          submitting={submitting}
          pricingReady={pricingReady}
        />

        {form.paymentMethod === 'Online' && createdOrderId && (
          <OnlinePayment
            orderId={createdOrderId}
            amount={discountedTotal}
            user={user}
            submitting={submitting}
            onSuccess={handlePaymentSuccess}
            onFailure={handlePaymentFailure}
          />
        )}

        <OrderSummary
          cart={cart}
          originalTotal={originalTotal}
          discountedTotal={discountedTotal}
          discountAmount={discountAmount}
          shippingFee={shippingFee}
        />
      </div>
    </div>
  );
}