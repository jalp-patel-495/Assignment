import { useEffect, useState } from 'react';
import { CalendarClock, Check, Copy, Sparkles } from 'lucide-react';
import { evaluateOfferConfig } from '../utils/offerUtils';

const MAX_TIMEOUT_MS = 2147483647;

export default function OfferBanner({ onActiveOfferChange }) {
  const [offerState, setOfferState] = useState({ visible: false, offer: null });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let expiryTimerId = null;
    let pollTimerId = null;

    function applyEvaluation(config) {
      if (!isMounted) return;

      const now = new Date();
      const evaluation = evaluateOfferConfig(config, now);

      if (evaluation.visible) {
        setOfferState({ visible: true, offer: evaluation.offer });
        onActiveOfferChange?.(evaluation.offer);

        // Schedule automatic hide as soon as endDate passes while the page is open
        const msUntilEnd = evaluation.offer.endDate.getTime() - now.getTime();
        if (msUntilEnd >= 0 && msUntilEnd < MAX_TIMEOUT_MS) {
          clearTimeout(expiryTimerId);
          expiryTimerId = setTimeout(() => {
            applyEvaluation(config);
          }, msUntilEnd + 50);
        }
      } else {
        setOfferState({ visible: false, offer: null });
        onActiveOfferChange?.(null);

        // If before startDate, schedule automatic reveal when startDate arrives
        if (evaluation.reason === 'before_start_date' && evaluation.startDate) {
          const msUntilStart = evaluation.startDate.getTime() - now.getTime();
          if (msUntilStart >= 0 && msUntilStart < MAX_TIMEOUT_MS) {
            clearTimeout(expiryTimerId);
            expiryTimerId = setTimeout(() => {
              applyEvaluation(config);
            }, msUntilStart + 50);
          }
        }
      }
    }

    async function loadOfferConfig() {
      try {
        const response = await fetch('/data/offer-config.json', {
          cache: 'no-store',
        });
        if (!response.ok) {
          throw new Error(`Offer config HTTP ${response.status}`);
        }
        const config = await response.json();
        applyEvaluation(config);

        // Periodic re-check every 30s to handle system clock changes or multi-offer schedules
        pollTimerId = setInterval(() => {
          applyEvaluation(config);
        }, 30000);
      } catch {
        // Fail safely: hide banner if offer-config.json is missing or invalid
        if (!isMounted) return;
        setOfferState({ visible: false, offer: null });
        onActiveOfferChange?.(null);
      }
    }

    loadOfferConfig();

    return () => {
      isMounted = false;
      clearTimeout(expiryTimerId);
      clearInterval(pollTimerId);
    };
  }, [onActiveOfferChange]);

  const handleCopyCode = async () => {
    const code = offerState.offer?.code;
    if (!code) return;

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = code;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'absolute';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked; keep UI clean without uncaught errors
      setCopied(false);
    }
  };

  if (!offerState.visible || !offerState.offer) {
    return null;
  }

  const { title, description, code, endDate } = offerState.offer;
  const formattedEnd = endDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });

  return (
    <aside className="offer-banner" aria-label="Special Offer">
      <div className="container offer-banner-inner">
        <div className="offer-banner-copy">
          <span className="offer-pill">
            <Sparkles size={14} aria-hidden="true" />
            <span>{title}</span>
          </span>
          <p className="offer-description">{description}</p>
        </div>

        {code ? (
          <div className="offer-code-group">
            <span className="offer-code-label">Code:</span>
            <code className="offer-code-chip">{code}</code>
            <button
              type="button"
              className={`offer-copy-btn ${copied ? 'is-copied' : ''}`}
              onClick={handleCopyCode}
              aria-live="polite"
            >
              {copied ? (
                <>
                  <Check size={14} aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy size={14} aria-hidden="true" />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="offer-code-group">
            <span className="offer-validity-chip">
              <CalendarClock size={14} aria-hidden="true" />
              <span>Limited Time • Valid till {formattedEnd}</span>
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
