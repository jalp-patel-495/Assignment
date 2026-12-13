import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_PRODUCT_ID,
  FALLBACK_IMAGE_SRC,
  getProductConfigById,
  sanitizeQuantity,
} from './utils/validators';
import {
  advanceDeliveryStage,
  createOrderRecord,
  loadOrderHistory,
  saveOrderHistory,
} from './utils/orderHistory';
import OfferBanner from './components/OfferBanner';
import Header from './components/Header';
import ProductPage from './components/ProductPage';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import OrderHistoryDrawer from './components/OrderHistoryDrawer';

function getInitialProductIdFromUrl() {
  if (typeof window === 'undefined') return DEFAULT_PRODUCT_ID;
  const params = new URLSearchParams(window.location.search);
  const paramId = params.get('product');
  return paramId ? paramId : DEFAULT_PRODUCT_ID;
}

export default function App() {
  const [selectedProductId, setSelectedProductId] = useState(getInitialProductIdFromUrl);
  const [cartItems, setCartItems] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [orderHistory, setOrderHistory] = useState(() => loadOrderHistory());
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [activeOffer, setActiveOffer] = useState(null);
  const [demoOrderPlaced, setDemoOrderPlaced] = useState(null);

  useEffect(() => {
    const handlePopState = () => {
      setSelectedProductId(getInitialProductIdFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleSelectProduct = useCallback((nextId) => {
    setSelectedProductId(nextId);
    setAddedFeedback(false);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (getProductConfigById(nextId)) {
        url.searchParams.set('product', nextId);
      } else {
        url.searchParams.delete('product');
      }
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const upsertCartItem = useCallback((product, qty) => {
    const safeQty = sanitizeQuantity(qty);
    const primaryImage =
      Array.isArray(product.images) && product.images.length > 0
        ? product.images[0].src
        : FALLBACK_IMAGE_SRC;

    setCartItems((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: sanitizeQuantity(item.quantity + safeQty) }
            : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          pack: product.pack,
          price: product.price,
          mrp: product.mrp,
          currency: product.currency || '₹',
          image: primaryImage,
          quantity: safeQty,
        },
      ];
    });
  }, []);

  const handleAddToCart = useCallback(
    (product, qty) => {
      setDemoOrderPlaced(null);
      upsertCartItem(product, qty);
      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 2000);
    },
    [upsertCartItem]
  );

  const handleBuyNow = useCallback(
    (product, qty) => {
      setDemoOrderPlaced(null);
      upsertCartItem(product, qty);
      setIsHistoryOpen(false);
      setIsCartOpen(true);
    },
    [upsertCartItem]
  );

  const handleUpdateCartQty = useCallback((productId, nextQty) => {
    const safeQty = sanitizeQuantity(nextQty);
    setCartItems((prev) =>
      prev.map((item) =>
        item.id === productId ? { ...item, quantity: safeQty } : item
      )
    );
  }, []);

  const handleRemoveCartItem = useCallback((productId) => {
    setCartItems((prev) => prev.filter((item) => item.id !== productId));
  }, []);

  const handleClearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const handlePlaceDemoOrder = useCallback(
    (checkoutDetails = {}) => {
      const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
      const discountAmount = Math.min(
        subtotal,
        Math.max(0, Number(checkoutDetails.discountAmount) || 0)
      );
      const finalTotal = Math.max(0, subtotal - discountAmount);
      const reference = `DB-${Math.floor(100000 + Math.random() * 900000)}`;

      const orderRecord = createOrderRecord({
        reference,
        items: cartItems,
        subtotal,
        discountAmount,
        total: finalTotal,
        promoCode: checkoutDetails.appliedPromoCode || null,
        address: checkoutDetails.address || null,
        paymentMethod: checkoutDetails.paymentMethod || 'cod',
        paymentSummary: checkoutDetails.paymentSummary || null,
      });

      setOrderHistory((prev) => {
        const next = [orderRecord, ...prev];
        saveOrderHistory(next);
        return next;
      });

      setDemoOrderPlaced(orderRecord);
      setCartItems([]);
    },
    [cartItems]
  );

  const handleAdvanceDelivery = useCallback((reference) => {
    setOrderHistory((prev) => {
      const next = prev.map((order) =>
        order.reference === reference ? advanceDeliveryStage(order) : order
      );
      saveOrderHistory(next);
      return next;
    });
  }, []);

  const handleClearHistory = useCallback(() => {
    setOrderHistory([]);
    saveOrderHistory([]);
  }, []);

  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="app-shell">
      <OfferBanner onActiveOfferChange={setActiveOffer} />

      <Header
        cartCount={totalCartCount}
        orderCount={orderHistory.length}
        onOpenCart={() => {
          setDemoOrderPlaced(null);
          setIsHistoryOpen(false);
          setIsCartOpen(true);
        }}
        onOpenHistory={() => {
          setIsCartOpen(false);
          setIsHistoryOpen(true);
        }}
        onSelectHome={() => handleSelectProduct(DEFAULT_PRODUCT_ID)}
      />

      <ProductPage
        selectedProductId={selectedProductId}
        onSelectProduct={handleSelectProduct}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        addedFeedback={addedFeedback}
      />

      <Footer
        selectedProductId={selectedProductId}
        onSelectProduct={handleSelectProduct}
      />

      <CartDrawer
        isOpen={isCartOpen}
        items={cartItems}
        activeOffer={activeOffer}
        demoOrderPlaced={demoOrderPlaced}
        onClose={() => {
          setIsCartOpen(false);
          setDemoOrderPlaced(null);
        }}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        onPlaceDemoOrder={handlePlaceDemoOrder}
        onOpenOrderHistory={() => {
          setIsCartOpen(false);
          setDemoOrderPlaced(null);
          setIsHistoryOpen(true);
        }}
      />

      <OrderHistoryDrawer
        isOpen={isHistoryOpen}
        orders={orderHistory}
        onClose={() => setIsHistoryOpen(false)}
        onAdvanceDelivery={handleAdvanceDelivery}
        onClearHistory={handleClearHistory}
      />
    </div>
  );
}
