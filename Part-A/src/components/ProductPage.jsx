import { useEffect, useState } from 'react';
import { AlertTriangle, Coffee, RefreshCw, Sparkles } from 'lucide-react';
import {
  DEFAULT_PRODUCT_ID,
  SUPPORTED_PRODUCTS,
  getProductConfigById,
  sanitizeQuantity,
  validateProductData,
} from '../utils/validators';
import ProductGallery from './ProductGallery';
import ProductDetails from './ProductDetails';
import Benefits from './Benefits';
import Ingredients from './Ingredients';
import HowToServe from './HowToServe';
import FAQ from './FAQ';
import Reviews from './Reviews';

export default function ProductPage({
  selectedProductId,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  addedFeedback,
}) {
  const [catalog, setCatalog] = useState(SUPPORTED_PRODUCTS);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      try {
        const res = await fetch('/data/products/catalog.json', { cache: 'no-store' });
        if (!res.ok) return;
        const list = await res.json();
        if (
          active &&
          Array.isArray(list) &&
          list.length > 0 &&
          list.every((item) => item && item.id && item.label && item.jsonPath)
        ) {
          setCatalog(list);
        }
      } catch {
        // Keep SUPPORTED_PRODUCTS fallback safely
      }
    }
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadSelectedProduct() {
      setLoading(true);
      setError(null);
      setQuantity(1);

      const productConfig = getProductConfigById(selectedProductId, catalog);
      if (!productConfig) {
        if (!active) return;
        setProduct(null);
        setError(
          `Unknown product selection "${selectedProductId}". Please choose one of our available Daily Brew cold brew packs.`
        );
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(productConfig.jsonPath, {
          signal: controller.signal,
          cache: 'no-store',
        });

        if (!response.ok) {
          throw new Error(
            `Could not load product configuration (${response.status} ${response.statusText}).`
          );
        }

        let rawJson;
        try {
          rawJson = await response.json();
        } catch {
          throw new Error('Product JSON file contains malformed JSON syntax.');
        }

        const validation = validateProductData(rawJson);
        if (!validation.valid) {
          throw new Error(validation.error);
        }

        if (!active) return;
        setProduct(validation.data);
        setError(null);
      } catch (err) {
        if (err.name === 'AbortError' || !active) return;
        setProduct(null);
        setError(err.message || 'Unable to load product details right now.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadSelectedProduct();

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedProductId, reloadNonce, catalog]);

  const handleQuantityChange = (nextQty) => {
    setQuantity(sanitizeQuantity(nextQty));
  };

  return (
    <main id="home">
      <section id="product-showcase" className="product-hero-section">
        <div className="container">
          {/* Breadcrumb & Dynamic JSON Product Switcher */}
          <div className="showcase-topbar">
            <nav className="breadcrumb" aria-label="Breadcrumb">
              <a href="#home">Home</a>
              <span aria-hidden="true">/</span>
              <a href="#product-showcase">Shop</a>
              <span aria-hidden="true">/</span>
              <span className="breadcrumb-current">
                {product ? product.name : 'Cold Brew'}
              </span>
            </nav>

            <div className="product-switcher" role="group" aria-label="Choose Cold Brew flavor">
              <span className="switcher-label">Select Flavor:</span>
              <div className="switcher-pills">
                {catalog.map((item) => {
                  const isActive = selectedProductId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`switcher-pill ${isActive ? 'is-active' : ''}`}
                      aria-pressed={isActive}
                      onClick={() => onSelectProduct(item.id)}
                    >
                      <span className="switcher-pill-title">{item.label}</span>
                      <span className="switcher-pill-sub">{item.shortNote}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="product-skeleton" role="status" aria-live="polite">
              <div className="skeleton-gallery" />
              <div className="skeleton-details">
                <div className="skeleton-line short" />
                <div className="skeleton-line title" />
                <div className="skeleton-line medium" />
                <div className="skeleton-box" />
                <div className="skeleton-line" />
                <div className="skeleton-line" />
              </div>
            </div>
          )}

          {/* Error State */}
          {!loading && error && (
            <div className="error-panel" role="alert">
              <div className="error-icon" aria-hidden="true">
                <AlertTriangle size={28} />
              </div>
              <h2>Unable to Display Product</h2>
              <p>{error}</p>
              <div className="error-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setReloadNonce((n) => n + 1)}
                >
                  <RefreshCw size={16} aria-hidden="true" />
                  <span>Retry Loading</span>
                </button>
                {selectedProductId !== DEFAULT_PRODUCT_ID && (
                  <button
                    type="button"
                    className="btn btn-accent"
                    onClick={() => onSelectProduct(DEFAULT_PRODUCT_ID)}
                  >
                    <Coffee size={16} aria-hidden="true" />
                    <span>Load Classic Cold Brew</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Validated Product Showcase */}
          {!loading && !error && product && (
            <div className="product-grid">
              <ProductGallery
                key={product.id}
                images={product.images}
                productName={product.name}
                discountLabel={product.discountLabel}
                badge={product.badge}
              />

              <ProductDetails
                product={product}
                quantity={quantity}
                onQuantityChange={handleQuantityChange}
                onAddToCart={onAddToCart}
                onBuyNow={onBuyNow}
                addedFeedback={addedFeedback}
              />
            </div>
          )}
        </div>
      </section>

      {!loading && !error && product && (
        <>
          <Benefits benefits={product.benefits} productName={product.name} />

          <Ingredients ingredients={product.ingredients} />

          <HowToServe steps={product.howToServe} />

          {/* Brand Story Band for About Us navigation */}
          <section id="about-us" className="section story-band">
            <div className="container story-grid">
              <div className="story-content">
                <span className="story-eyebrow">
                  <Sparkles size={14} aria-hidden="true" />
                  <span>About Daily Brew</span>
                </span>
                <h2 className="story-title">
                  Slow-Steeped in Bengaluru, Sourced from Chikmagalur Estates
                </h2>
                <p className="story-text">
                  Daily Brew began with a simple obsession: cold brew shouldn’t taste
                  burnt, watery, or overly sweet. We partner directly with shade-grown
                  Arabica farms in Chikmagalur, roast in micro-batches, and steep every
                  drop in cold triple-filtered water for 18 hours before sealing in
                  UV-protective chilled aluminum cans.
                </p>
              </div>
              <div className="story-stats">
                <div className="story-stat-card">
                  <strong>18 hrs</strong>
                  <span>Cold-water extraction</span>
                </div>
                <div className="story-stat-card">
                  <strong>100%</strong>
                  <span>Single-origin Arabica</span>
                </div>
                <div className="story-stat-card">
                  <strong>-65%</strong>
                  <span>Lower acidity vs hot brew</span>
                </div>
                <div className="story-stat-card">
                  <strong>200 ml</strong>
                  <span>Ready-to-pour chilled cans</span>
                </div>
              </div>
            </div>
          </section>

          <FAQ key={product.id} faqs={product.faqs} />

          <Reviews reviews={product.reviews} />
        </>
      )}
    </main>
  );
}
