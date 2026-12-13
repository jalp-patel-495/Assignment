/**
 * Pure offer-banner validation and date evaluation utilities.
 * Ensures offer visibility is strictly driven by JSON configuration,
 * never hardcoded dates, and fails safely on malformed config or invalid dates.
 * Supports both single-offer JSON objects (e.g. "Flat 15% off with code BREW15"
 * or "Buy 2 get 1 free" without a code) and `{ offers: [...] }` campaign lists.
 */

/**
 * Parses an ISO date string safely. Returns null if missing or invalid.
 */
export function parseValidDate(dateInput) {
  if (typeof dateInput !== 'string' || !dateInput.trim()) {
    return null;
  }
  const timestamp = Date.parse(dateInput);
  if (Number.isNaN(timestamp)) {
    return null;
  }
  return new Date(timestamp);
}

/**
 * Extracts a numeric percentage discount from config (`discountPercent` or `XX%` in description).
 */
export function resolveDiscountPercent(entry) {
  const explicit = Number(entry?.discountPercent);
  if (Number.isFinite(explicit) && explicit > 0 && explicit <= 90) {
    return Math.round(explicit);
  }
  const descMatch = /(\d{1,2})\s*%/.exec(String(entry?.description || ''));
  if (descMatch) {
    const parsed = Number(descMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 90) {
      return parsed;
    }
  }
  return 0;
}

/**
 * Evaluates a single offer entry against `referenceDate`.
 */
function evaluateSingleOffer(entry, referenceDate) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    return { visible: false, reason: 'missing_or_invalid_config' };
  }

  if (entry.enabled !== true) {
    return { visible: false, reason: 'disabled' };
  }

  const title = typeof entry.title === 'string' ? entry.title.trim() : '';
  const description =
    typeof entry.description === 'string' ? entry.description.trim() : '';
  const code = typeof entry.code === 'string' ? entry.code.trim() : '';

  if (!title && !description) {
    return { visible: false, reason: 'incomplete_offer_fields' };
  }

  const start = parseValidDate(entry.startDate);
  const end = parseValidDate(entry.endDate);

  if (!start || !end) {
    return { visible: false, reason: 'invalid_dates' };
  }

  if (end.getTime() < start.getTime()) {
    return { visible: false, reason: 'end_before_start' };
  }

  const nowMs =
    referenceDate instanceof Date && !Number.isNaN(referenceDate.getTime())
      ? referenceDate.getTime()
      : Date.now();

  if (nowMs < start.getTime()) {
    return { visible: false, reason: 'before_start_date', startDate: start, endDate: end };
  }

  if (nowMs > end.getTime()) {
    return { visible: false, reason: 'after_end_date' };
  }

  return {
    visible: true,
    reason: 'active',
    offer: {
      title: title || 'Special Offer',
      description: description || title,
      code,
      discountPercent: resolveDiscountPercent(entry),
      startDate: start,
      endDate: end,
    },
  };
}

/**
 * Evaluates whether the JSON offer config should be displayed at `referenceDate`.
 */
export function evaluateOfferConfig(config, referenceDate = new Date()) {
  if (!config || typeof config !== 'object') {
    return { visible: false, reason: 'missing_or_invalid_config' };
  }

  const candidateList = Array.isArray(config)
    ? config
    : Array.isArray(config.offers)
      ? config.offers
      : null;

  if (candidateList) {
    if (candidateList.length === 0) {
      return { visible: false, reason: 'empty_offers_list' };
    }
    let lastReason = 'no_active_offer';
    for (const item of candidateList) {
      const result = evaluateSingleOffer(item, referenceDate);
      if (result.visible) {
        return result;
      }
      lastReason = result.reason;
    }
    return { visible: false, reason: lastReason };
  }

  return evaluateSingleOffer(config, referenceDate);
}

/**
 * Validates an entered promo code against the currently active offer and calculates discount.
 */
export function applyPromoCode(enteredCode, subtotal, activeOffer) {
  const safeSubtotal = Number.isFinite(Number(subtotal)) && Number(subtotal) > 0
    ? Number(subtotal)
    : 0;
  const trimmed = String(enteredCode || '').trim().toUpperCase();

  if (!trimmed) {
    return {
      valid: false,
      error: 'Please enter a promo code.',
      code: '',
      discountPercent: 0,
      discountAmount: 0,
      finalTotal: safeSubtotal,
    };
  }

  if (!activeOffer || !activeOffer.code) {
    return {
      valid: false,
      error: 'No active coupon code is available right now.',
      code: '',
      discountPercent: 0,
      discountAmount: 0,
      finalTotal: safeSubtotal,
    };
  }

  if (trimmed !== String(activeOffer.code).trim().toUpperCase()) {
    return {
      valid: false,
      error: `Invalid promo code "${trimmed}". Try ${activeOffer.code}.`,
      code: '',
      discountPercent: 0,
      discountAmount: 0,
      finalTotal: safeSubtotal,
    };
  }

  const percent = resolveDiscountPercent(activeOffer);
  const discountAmount = Math.min(
    safeSubtotal,
    Math.round((safeSubtotal * percent) / 100)
  );

  return {
    valid: true,
    error: '',
    code: activeOffer.code,
    discountPercent: percent,
    discountAmount,
    finalTotal: Math.max(0, safeSubtotal - discountAmount),
  };
}
