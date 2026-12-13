import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MapPin,
  PackageCheck,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { FALLBACK_IMAGE_SRC, formatPrice } from '../utils/validators';
import {
  DELIVERY_STAGES,
  filterOrdersByQuery,
} from '../utils/orderHistory';

function formatBookedTimestamp(isoString) {
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return 'Just now';
  return new Date(ts).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function OrderHistoryDrawer({
  isOpen,
  orders = [],
  onClose,
  onAdvanceDelivery,
  onClearHistory,
}) {
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) {
    return null;
  }

  const filteredOrders = filterOrdersByQuery(orders, searchQuery);

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Order History and Delivery Status"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="cart-drawer history-drawer">
        <div className="cart-drawer-header">
          <div className="cart-drawer-title-group">
            <PackageCheck size={20} aria-hidden="true" />
            <h2>Order History ({orders.length})</h2>
          </div>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="Close order history"
          >
            <X size={20} />
          </button>
        </div>

        <div className="cart-drawer-body">
          {orders.length > 0 && (
            <div className="history-search-wrap">
              <Search size={16} className="history-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="history-search-input"
                placeholder="Check by Order ID (e.g. DB-), name, or coffee..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search order bookings"
              />
            </div>
          )}

          {orders.length === 0 ? (
            <div className="cart-empty-state">
              <PackageCheck size={40} strokeWidth={1.6} aria-hidden="true" />
              <h3>No order bookings yet</h3>
              <p>
                Book a demo order from your cart or Buy Now to track its booking
                reference, delivery address, and live delivery stages here.
              </p>
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Shop Cold Brew
              </button>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="cart-empty-state">
              <Search size={34} strokeWidth={1.6} aria-hidden="true" />
              <h3>No matching booking found</h3>
              <p>No demo orders matched “{searchQuery}”.</p>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setSearchQuery('')}
              >
                Show All Orders
              </button>
            </div>
          ) : (
            <div className="history-orders-list">
              {filteredOrders.map((order) => {
                const stageIdx = Math.max(
                  0,
                  Math.min(
                    DELIVERY_STAGES.length - 1,
                    Number(order.deliveryStageIndex) || 0
                  )
                );
                const currentStage = DELIVERY_STAGES[stageIdx];
                const isDelivered = stageIdx >= DELIVERY_STAGES.length - 1;

                return (
                  <article key={order.reference} className="history-order-card">
                    <div className="history-card-top">
                      <div>
                        <span className="history-ref-label">Booking ID</span>
                        <h3 className="history-ref-code">{order.reference}</h3>
                        <p className="history-date">
                          <Clock size={12} aria-hidden="true" />
                          <span>{formatBookedTimestamp(order.orderedAt)}</span>
                        </p>
                      </div>
                      <div className="history-status-col">
                        <span
                          className={`history-status-pill ${isDelivered ? 'is-delivered' : ''}`}
                        >
                          {isDelivered ? (
                            <CheckCircle2 size={13} aria-hidden="true" />
                          ) : (
                            <Truck size={13} aria-hidden="true" />
                          )}
                          <span>{currentStage.label}</span>
                        </span>
                        <strong className="history-total">
                          {formatPrice(order.total)}
                        </strong>
                      </div>
                    </div>

                    {Array.isArray(order.items) && order.items.length > 0 && (
                      <ul className="history-items-mini">
                        {order.items.map((item, idx) => (
                          <li key={`${order.reference}-${item.id}-${idx}`}>
                            <img
                              src={item.image || FALLBACK_IMAGE_SRC}
                              alt=""
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = FALLBACK_IMAGE_SRC;
                              }}
                            />
                            <div className="history-item-meta">
                              <strong>{item.name}</strong>
                              <span>
                                {item.pack} × {item.quantity}
                              </span>
                            </div>
                            <span className="history-item-price">
                              {formatPrice(item.price * item.quantity, item.currency)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {order.address && (
                      <div className="history-address-box">
                        <div className="history-box-label">
                          <MapPin size={13} aria-hidden="true" />
                          <span>Delivery Address</span>
                        </div>
                        <p>
                          <strong>{order.address.fullName}</strong> ({order.address.phone})
                        </p>
                        <p>
                          {order.address.street}, {order.address.city},{' '}
                          {order.address.state} – {order.address.pincode}
                        </p>
                      </div>
                    )}

                    <div className="history-payment-line">
                      <span>Payment:</span>
                      <strong>{order.paymentSummary || 'Demo Order'}</strong>
                    </div>
                    {order.discountAmount > 0 && (
                      <div className="history-payment-line history-discount-line">
                        <span>Promo Applied ({order.promoCode}):</span>
                        <strong>−{formatPrice(order.discountAmount)} saved</strong>
                      </div>
                    )}

                    {/* 4-Step Delivery Progress Tracker */}
                    <div className="delivery-tracker" aria-label="Delivery progress">
                      <div className="delivery-tracker-head">
                        <span>Delivery Progress</span>
                        <span className="delivery-eta">
                          {isDelivered
                            ? 'Delivered Chilled'
                            : `Est. Delivery: ${order.estimatedDelivery || '24h'}`}
                        </span>
                      </div>

                      <ol className="delivery-steps">
                        {DELIVERY_STAGES.map((stage, idx) => {
                          const completed = idx <= stageIdx;
                          const active = idx === stageIdx;
                          return (
                            <li
                              key={stage.id}
                              className={`delivery-step ${completed ? 'is-done' : ''} ${active ? 'is-current' : ''}`}
                            >
                              <span className="delivery-dot" aria-hidden="true" />
                              <div className="delivery-step-text">
                                <strong>{stage.label}</strong>
                                {active && <p>{stage.detail}</p>}
                              </div>
                            </li>
                          );
                        })}
                      </ol>

                      {!isDelivered && (
                        <button
                          type="button"
                          className="advance-delivery-btn"
                          onClick={() => onAdvanceDelivery(order.reference)}
                        >
                          <Truck size={14} aria-hidden="true" />
                          <span>Simulate Next Delivery Update</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {orders.length > 0 && (
          <div className="cart-drawer-footer">
            <button
              type="button"
              className="btn btn-ghost btn-full"
              onClick={onClearHistory}
            >
              <Trash2 size={16} aria-hidden="true" />
              <span>Clear Order History</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
