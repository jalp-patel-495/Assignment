/**
 * Pure validation and formatting utilities for Daily Brew JSON product data.
 * Designed to fail safely with descriptive, user-friendly error messages.
 */

export const SUPPORTED_PRODUCTS = [
  {
    id: 'classic-cold-brew',
    label: 'Classic Cold Brew',
    shortNote: '18-Hour Pure Arabica',
    jsonPath: '/data/products/classic-cold-brew.json',
  },
  {
    id: 'hazelnut-cold-brew',
    label: 'Hazelnut Cold Brew',
    shortNote: 'Roasted Hazelnut Infusion',
    jsonPath: '/data/products/hazelnut-cold-brew.json',
  },
  {
    id: 'vanilla-cold-brew',
    label: 'Vanilla Cold Brew',
    shortNote: 'Madagascar Vanilla Bean',
    jsonPath: '/data/products/vanilla-cold-brew.json',
  },
  {
    id: 'mocha-cold-brew',
    label: 'Dark Mocha Cold Brew',
    shortNote: 'Belgian Cocoa & Espresso',
    jsonPath: '/data/products/mocha-cold-brew.json',
  },
];

export const DEFAULT_PRODUCT_ID = 'classic-cold-brew';
export const FALLBACK_IMAGE_SRC = '/images/coffee-fallback.svg';

/**
 * Resolves a product config by ID from an optional dynamic catalog list.
 * Returns null if the selection is invalid.
 */
export function getProductConfigById(productId, catalog = SUPPORTED_PRODUCTS) {
  if (typeof productId !== 'string' || !productId.trim()) {
    return null;
  }
  const list = Array.isArray(catalog) && catalog.length > 0 ? catalog : SUPPORTED_PRODUCTS;
  return list.find((item) => item.id === productId.trim()) || null;
}

/**
 * Validates raw parsed JSON against the required Daily Brew product schema.
 * Returns { valid: true, data } or { valid: false, error: string }.
 */
export function validateProductData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      error: 'Product data is empty or has an invalid format.',
    };
  }

  const requiredStrings = ['id', 'name', 'pack', 'description'];
  for (const field of requiredStrings) {
    if (typeof raw[field] !== 'string' || !raw[field].trim()) {
      return {
        valid: false,
        error: `Product data is missing required field: "${field}".`,
      };
    }
  }

  const price = Number(raw.price);
  const mrp = Number(raw.mrp);
  if (!Number.isFinite(price) || price <= 0) {
    return {
      valid: false,
      error: 'Invalid product price in JSON configuration.',
    };
  }
  if (!Number.isFinite(mrp) || mrp <= 0 || mrp < price) {
    return {
      valid: false,
      error: 'Invalid product MRP in JSON configuration (must be >= price).',
    };
  }

  const rating = Number(raw.rating ?? 0);
  const normalizedRating =
    Number.isFinite(rating) && rating >= 0 && rating <= 5 ? rating : 4.5;

  const images = Array.isArray(raw.images)
    ? raw.images
        .filter((img) => img && typeof img.src === 'string' && img.src.trim())
        .map((img, index) => ({
          src: img.src.trim(),
          alt:
            typeof img.alt === 'string' && img.alt.trim()
              ? img.alt.trim()
              : `${raw.name} view ${index + 1}`,
          caption:
            typeof img.caption === 'string' ? img.caption.trim() : '',
        }))
    : [];

  if (images.length === 0) {
    images.push({
      src: FALLBACK_IMAGE_SRC,
      alt: `${raw.name} placeholder image`,
      caption: raw.pack,
    });
  }

  const benefits = Array.isArray(raw.benefits)
    ? raw.benefits.filter(
        (b) =>
          b &&
          typeof b.title === 'string' &&
          b.title.trim() &&
          typeof b.description === 'string' &&
          b.description.trim()
      )
    : [];

  const faqs = Array.isArray(raw.faqs)
    ? raw.faqs.filter(
        (f) =>
          f &&
          typeof f.question === 'string' &&
          f.question.trim() &&
          typeof f.answer === 'string' &&
          f.answer.trim()
      )
    : [];

  const howToServe = Array.isArray(raw.howToServe)
    ? raw.howToServe.filter(
        (step) =>
          step &&
          typeof step.title === 'string' &&
          step.title.trim() &&
          typeof step.description === 'string' &&
          step.description.trim()
      )
    : [];

  const computedDiscountPercent =
    mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

  const discountLabel =
    typeof raw.discountLabel === 'string' && raw.discountLabel.trim()
      ? raw.discountLabel.trim()
      : computedDiscountPercent > 0
        ? `${computedDiscountPercent}% OFF`
        : '';

  const ingredients =
    raw.ingredients && typeof raw.ingredients === 'object'
      ? {
          summary:
            typeof raw.ingredients.summary === 'string'
              ? raw.ingredients.summary
              : '',
          items: Array.isArray(raw.ingredients.items)
            ? raw.ingredients.items.filter((i) => i && typeof i.name === 'string')
            : [],
          highlights: Array.isArray(raw.ingredients.highlights)
            ? raw.ingredients.highlights.filter((h) => typeof h === 'string')
            : [],
          nutritionPerBottle:
            raw.ingredients.nutritionPerBottle &&
            typeof raw.ingredients.nutritionPerBottle === 'object'
              ? raw.ingredients.nutritionPerBottle
              : null,
        }
      : { summary: '', items: [], highlights: [], nutritionPerBottle: null };

  const reviewsObj =
    raw.reviews && typeof raw.reviews === 'object' ? raw.reviews : {};
  const reviewItems = Array.isArray(reviewsObj.items)
    ? reviewsObj.items.filter(
        (r) =>
          r &&
          typeof r.author === 'string' &&
          r.author.trim() &&
          typeof r.comment === 'string' &&
          r.comment.trim()
      )
    : [];

  return {
    valid: true,
    data: {
      id: raw.id.trim(),
      slug: typeof raw.slug === 'string' && raw.slug.trim() ? raw.slug.trim() : raw.id.trim(),
      name: raw.name.trim(),
      subtitle: typeof raw.subtitle === 'string' ? raw.subtitle.trim() : '',
      tagline: typeof raw.tagline === 'string' ? raw.tagline.trim() : '',
      pack: raw.pack.trim(),
      badge: typeof raw.badge === 'string' ? raw.badge.trim() : '',
      roastLevel: typeof raw.roastLevel === 'string' ? raw.roastLevel.trim() : '',
      caffeinePerBottle:
        typeof raw.caffeinePerBottle === 'string' ? raw.caffeinePerBottle.trim() : '',
      price,
      mrp,
      currency: typeof raw.currency === 'string' && raw.currency.trim() ? raw.currency.trim() : '₹',
      discountLabel,
      discountPercent: computedDiscountPercent,
      rating: normalizedRating,
      reviewCount:
        Number.isFinite(Number(raw.reviewCount)) && Number(raw.reviewCount) >= 0
          ? Number(raw.reviewCount)
          : reviewItems.length,
      inStock: raw.inStock !== false,
      stockNote: typeof raw.stockNote === 'string' ? raw.stockNote.trim() : '',
      description: raw.description.trim(),
      images,
      benefits,
      ingredients,
      howToServe,
      faqs,
      reviews: {
        demoNotice:
          typeof reviewsObj.demoNotice === 'string' && reviewsObj.demoNotice.trim()
            ? reviewsObj.demoNotice.trim()
            : 'Sample demonstration reviews shown to illustrate customer feedback.',
        averageRating: Number.isFinite(Number(reviewsObj.averageRating))
          ? Number(reviewsObj.averageRating)
          : normalizedRating,
        totalReviews: Number.isFinite(Number(reviewsObj.totalReviews))
          ? Number(reviewsObj.totalReviews)
          : Number(raw.reviewCount) || reviewItems.length,
        items: reviewItems,
      },
    },
  };
}

/**
 * Clamps product quantity safely to an integer >= 1 (and <= 20 for cart sanity).
 */
export function sanitizeQuantity(value, max = 20) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 1) {
    return 1;
  }
  return Math.min(Math.floor(num), max);
}

/**
 * Formats INR or currency price cleanly.
 */
export function formatPrice(amount, currency = '₹') {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) {
    return `${currency}0`;
  }
  return `${currency}${numeric.toLocaleString('en-IN')}`;
}
