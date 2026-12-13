import { useState } from 'react';
import { Coffee, Mail, MapPin, Phone, ShieldCheck, X } from 'lucide-react';
import { SUPPORTED_PRODUCTS } from '../utils/validators';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer({ selectedProductId, onSelectProduct }) {
  const [showReleaseGuide, setShowReleaseGuide] = useState(false);

  return (
    <footer id="contact" className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand-col">
          <div className="footer-brand">
            <span className="brand-mark brand-mark-light" aria-hidden="true">
              <Coffee size={20} strokeWidth={2.2} />
            </span>
            <div>
              <strong className="footer-brand-name">Daily Brew</strong>
              <span className="footer-brand-sub">Small-Batch Cold Brew Roastery</span>
            </div>
          </div>
          <p className="footer-about">
            Crafted with 100% single-origin Chikmagalur Arabica, cold-steeped for 18 hours
            in triple-filtered water for effortless smoothness in every 200 ml pack.
          </p>
          <button
            type="button"
            className="release-guide-trigger"
            onClick={() => setShowReleaseGuide(true)}
          >
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Safe Release &amp; Rollback Strategy</span>
          </button>
        </div>

        <div>
          <h3 className="footer-heading">Cold Brew Packs</h3>
          <ul className="footer-links">
            {SUPPORTED_PRODUCTS.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={`footer-link-btn ${selectedProductId === item.id ? 'is-current' : ''}`}
                  onClick={() => {
                    onSelectProduct?.(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="footer-heading">Explore</h3>
          <ul className="footer-links">
            <li>
              <a href="#home">Home</a>
            </li>
            <li>
              <a href="#product-showcase">Shop</a>
            </li>
            <li>
              <a href="#our-coffee">Our Coffee</a>
            </li>
            <li>
              <a href="#about-us">About Us</a>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="footer-heading">Contact Roastery</h3>
          <ul className="footer-contact">
            <li>
              <MapPin size={15} aria-hidden="true" />
              <span>Indiranagar, Bengaluru 560038</span>
            </li>
            <li>
              <Mail size={15} aria-hidden="true" />
              <span>hello@dailybrew.example</span>
            </li>
            <li>
              <Phone size={15} aria-hidden="true" />
              <span>+91 80 4123 8890</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <p>© {CURRENT_YEAR} Daily Brew Coffee Co. (Demo E-Commerce Showcase)</p>
          <p>Gutbasket Associate Software Engineer Internship — Part A</p>
        </div>
      </div>

      {showReleaseGuide && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="release-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowReleaseGuide(false);
          }}
        >
          <div className="release-modal">
            <div className="release-modal-header">
              <div className="release-modal-title-group">
                <ShieldCheck size={20} aria-hidden="true" />
                <h2 id="release-guide-title">Safe Live Release Strategy</h2>
              </div>
              <button
                type="button"
                className="drawer-close-btn"
                onClick={() => setShowReleaseGuide(false)}
                aria-label="Close safe release guide"
              >
                <X size={18} />
              </button>
            </div>

            <div className="release-modal-body">
              <div className="release-step-card">
                <strong>1. Preview Environment</strong>
                <p>
                  Deploy every branch to an isolated staging preview URL with
                  production-like product and offer JSON configs before merging to
                  production.
                </p>
              </div>
              <div className="release-step-card">
                <strong>2. Automated &amp; 375px QA Testing</strong>
                <p>
                  Run schema validation (<code>npm test</code>), linter (
                  <code>npm run lint</code>), and production build checks plus verify
                  mobile-first rendering at <code>375px</code> and offer boundary dates
                  (<code>startDate</code> / <code>endDate</code>).
                </p>
              </div>
              <div className="release-step-card">
                <strong>3. Instant Undo / Rollback Plan</strong>
                <p>
                  Because offers and SKU data live in external JSON files, a faulty
                  promotion can be turned off in seconds by setting{' '}
                  <code>"enabled": false</code> in <code>offer-config.json</code> or
                  reverting the immutable release build without touching React UI code.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
