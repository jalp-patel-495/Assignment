/**
 * Pure utilities for Daily Brew Order Booking & Delivery Tracking (localStorage-backed demo).
 */

export const ORDER_HISTORY_STORAGE_KEY = 'daily_brew_demo_orders_v1';

export const DELIVERY_STAGES = [
  {
    id: 'booked',
    label: 'Order Booked',
    detail: 'Your cold brew booking is confirmed at our Bengaluru roastery.',
  },
  {
    id: 'packed',
    label: 'Brewed & Chilled Pack',
    detail: 'Freshly bottled, sealed, and packed in insulated ice-gel sleeves.',
  },
  {
    id: 'out_for_delivery',
    label: 'Out for Delivery',
    detail: 'Chilled courier is on the way to your delivery address.',
  },
  {
    id: 'delivered',
    label: 'Delivered',
    detail: 'Order delivered chilled. Refrigerate at 2–4°C before serving.',
  },
];

/**
 * Generates an estimated delivery label (next day by default for chilled dispatch).
 */
export function getEstimatedDeliveryLabel(orderedAtIso) {
  const baseMs = Date.parse(orderedAtIso);
  const date = Number.isNaN(baseMs) ? new Date() : new Date(baseMs);
  const eta = new Date(date.getTime() + 24 * 60 * 60 * 1000);
  return eta.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/**
 * Creates a normalized order booking record for history and delivery tracking.
 */
export function createOrderRecord({
  reference,
  items = [],
  subtotal = 0,
  discountAmount = 0,
  total = 0,
  promoCode = null,
  address = null,
  paymentMethod = 'cod',
  paymentSummary = '',
  now = new Date(),
}) {
  const orderedAt = now instanceof Date && !Number.isNaN(now.getTime())
    ? now.toISOString()
    : new Date().toISOString();

  const itemCount = items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);

  return {
    reference: reference || `DB-${Math.floor(100000 + Math.random() * 900000)}`,
    orderedAt,
    estimatedDelivery: getEstimatedDeliveryLabel(orderedAt),
    deliveryStageIndex: 0,
    itemCount,
    subtotal: Number(subtotal) || Number(total) || 0,
    discountAmount: Number(discountAmount) || 0,
    total: Number(total) || 0,
    promoCode: promoCode || null,
    paymentMethod,
    paymentSummary,
    address,
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      pack: item.pack,
      price: item.price,
      currency: item.currency || '₹',
      image: item.image || '',
      quantity: item.quantity,
    })),
  };
}

/**
 * Safely loads saved demo orders from localStorage.
 */
export function loadOrderHistory() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(ORDER_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((o) => o && typeof o.reference === 'string');
  } catch {
    return [];
  }
}

/**
 * Safely persists demo orders to localStorage.
 */
export function saveOrderHistory(orders) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(
      ORDER_HISTORY_STORAGE_KEY,
      JSON.stringify(Array.isArray(orders) ? orders : [])
    );
  } catch {
    // Ignore storage quota / private-mode restrictions safely
  }
}

/**
 * Advances a demo order to the next delivery tracking stage (max index = 3).
 */
export function advanceDeliveryStage(order) {
  if (!order || typeof order !== 'object') return order;
  const current = Number(order.deliveryStageIndex) || 0;
  const nextIndex = Math.min(DELIVERY_STAGES.length - 1, current + 1);
  return {
    ...order,
    deliveryStageIndex: nextIndex,
  };
}

/**
 * Filters orders by reference ID, recipient name, or product name.
 */
export function filterOrdersByQuery(orders = [], query = '') {
  if (!Array.isArray(orders)) return [];
  const trimmed = String(query || '').trim().toLowerCase();
  if (!trimmed) return orders;

  return orders.filter((order) => {
    const refMatch = String(order.reference || '').toLowerCase().includes(trimmed);
    const nameMatch = String(order.address?.fullName || '').toLowerCase().includes(trimmed);
    const phoneMatch = String(order.address?.phone || '').toLowerCase().includes(trimmed);
    const itemMatch = Array.isArray(order.items)
      ? order.items.some((item) =>
          String(item.name || '').toLowerCase().includes(trimmed)
        )
      : false;
    return refMatch || nameMatch || phoneMatch || itemMatch;
  });
}
