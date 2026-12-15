import {
  CheckCircle2,
  Flame,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { formatPrice, sanitizeQuantity } from '../utils/validators';

export default function ProductDetails({
  product,
  quantity,
  onQuantityChange,
  onAddToCart,
  onBuyNow,
  addedFeedback,
}) {
  const safeQty = sanitizeQuantity(quantity);
  const currency = product.currency || '₹';
  const savings = Math.max(0, product.mrp - product.price);
  const lineTotal = product.price * safeQty;

  const handleDecrease = () => {
    if (safeQty <= 1) return;
    onQuantityChange(sanitizeQuantity(safeQty - 1));
  };

  const handleIncrease = () => {
    onQuantityChange(sanitizeQuantity(safeQty + 1));
  };

  return (
    <div className="product-details">
      <div className="product-meta-row">
        {product.pack && (
          <span className="meta-chip">
            <Package size={14} aria-hidden="true" />
            <span>{product.pack}</span>
          </span>
        )}
        {product.roastLevel && (
          <span className="meta-chip">
            <Flame size={14} aria-hidden="true" />
            <span>{product.roastLevel}</span>
          </span>
        )}
        {product.caffeinePerBottle && (
          <span className="meta-chip">
            <Zap size={14} aria-hidden="true" />
            <span>{product.caffeinePerBottle} caffeine</span>
          </span>
        )}
      </div>

      <h1 className="product-title">{product.name}</h1>

      {product.subtitle && <p className="product-subtitle">{product.subtitle}</p>}

      <div className="rating-row">
        <div className="stars-group" aria-label={`Rated ${product.rating} out of 5 stars`}>
          {Array.from({ length: 5 }).map((_, idx) => {
            const filled = idx < Math.round(product.rating);
            return (
              <Star
                key={idx}
                size={16}
                className={filled ? 'star-filled' : 'star-empty'}
                fill={filled ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            );
          })}
        </div>
        <span className="rating-score">{product.rating.toFixed(1)}</span>
        <a href="#reviews" className="rating-link">
          ({product.reviewCount} sample reviews)
        </a>
      </div>

      <div className="price-card">
        <div className="price-main-row">
          <span className="price-current">{formatPrice(product.price, currency)}</span>
          {product.mrp > product.price && (
            <span className="price-mrp">{formatPrice(product.mrp, currency)}</span>
          )}
          {product.discountLabel && (
            <span className="price-discount-pill">{product.discountLabel}</span>
          )}
        </div>
        <p className="price-tax-note">
          Inclusive of all taxes
          {savings > 0 ? ` • You save ${formatPrice(savings, currency)} per pack` : ''}
        </p>
      </div>

      <p className="product-description">{product.description}</p>

      {product.stockNote && (
        <p className="stock-status">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{product.stockNote}</span>
        </p>
      )}

      <div className="purchase-controls">
        <div className="quantity-group">
          <span className="quantity-label" id="qty-label">
            Quantity
          </span>
          <div className="quantity-stepper" role="group" aria-labelledby="qty-label">
            <button
              type="button"
              className="qty-btn"
              onClick={handleDecrease}
              disabled={safeQty <= 1}
              aria-label="Decrease quantity"
            >
              <Minus size={16} aria-hidden="true" />
            </button>
            <span className="qty-value" aria-live="polite">
              {safeQty}
            </span>
            <button
              type="button"
              className="qty-btn"
              onClick={handleIncrease}
              disabled={safeQty >= 20}
              aria-label="Increase quantity"
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="cta-buttons">
          <button
            type="button"
            className={`btn btn-primary btn-lg ${addedFeedback ? 'is-added' : ''}`}
            onClick={() => onAddToCart(product, safeQty)}
            disabled={!product.inStock}
          >
            <ShoppingBag size={18} aria-hidden="true" />
            <span>
              {addedFeedback
                ? 'Added to Cart!'
                : `Add to Cart — ${formatPrice(lineTotal, currency)}`}
            </span>
          </button>

          <button
            type="button"
            className="btn btn-accent btn-lg"
            onClick={() => onBuyNow(product, safeQty)}
            disabled={!product.inStock}
          >
            <span>Buy Now</span>
          </button>
        </div>
      </div>

      <div className="trust-strip">
        <div className="trust-item">
          <Truck size={16} aria-hidden="true" />
          <span>Chilled dispatch in 24h</span>
        </div>
        <div className="trust-item">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>100% Specialty Arabica</span>
        </div>
        <div className="trust-item">
          <Package size={16} aria-hidden="true" />
          <span>Recyclable chilled cans</span>
        </div>
      </div>
    </div>
  );
}
