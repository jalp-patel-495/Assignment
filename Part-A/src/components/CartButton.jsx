import { ShoppingBag } from 'lucide-react';

export default function CartButton({ itemCount = 0, onClick }) {
  const safeCount = Number.isFinite(Number(itemCount)) && itemCount > 0 ? Math.floor(itemCount) : 0;

  return (
    <button
      type="button"
      className="cart-btn"
      onClick={onClick}
      aria-label={`Open shopping cart (${safeCount} ${safeCount === 1 ? 'item' : 'items'})`}
    >
      <ShoppingBag size={20} strokeWidth={2} aria-hidden="true" />
      <span className="cart-btn-label">Cart</span>
      {safeCount > 0 && (
        <span className="cart-badge" aria-hidden="true">
          {safeCount > 99 ? '99+' : safeCount}
        </span>
      )}
    </button>
  );
}
