import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  FALLBACK_IMAGE_SRC,
  getProductConfigById,
  sanitizeQuantity,
  validateProductData,
} from '../src/utils/validators.js';
import { applyPromoCode, evaluateOfferConfig } from '../src/utils/offerUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function readJson(relativePath) {
  const fullPath = path.join(rootDir, relativePath);
  const raw = fs.readFileSync(fullPath, 'utf8');
  return JSON.parse(raw);
}

test('Classic Cold Brew JSON validates with expected fields', () => {
  const classic = readJson('public/data/products/classic-cold-brew.json');
  const result = validateProductData(classic);

  assert.equal(result.valid, true);
  assert.equal(result.data.name, 'Daily Brew Classic Cold Brew');
  assert.equal(result.data.pack, '200 ml × 6 pack');
  assert.equal(result.data.price, 540);
  assert.equal(result.data.mrp, 600);
  assert.equal(result.data.discountLabel, '10% OFF');
  assert.equal(result.data.benefits.length, 3);
  assert.equal(result.data.faqs.length, 4);
  assert.ok(result.data.reviews.items.length >= 3);
});

test('Hazelnut Cold Brew JSON validates with expected fields', () => {
  const hazelnut = readJson('public/data/products/hazelnut-cold-brew.json');
  const result = validateProductData(hazelnut);

  assert.equal(result.valid, true);
  assert.equal(result.data.name, 'Daily Brew Hazelnut Cold Brew');
  assert.equal(result.data.pack, '200 ml × 6 pack');
  assert.equal(result.data.price, 595);
  assert.equal(result.data.mrp, 700);
  assert.equal(result.data.discountLabel, '15% OFF');
  assert.equal(result.data.benefits.length, 3);
  assert.equal(result.data.faqs.length, 4);
  assert.ok(result.data.reviews.items.length >= 3);
});

test('Vanilla and Dark Mocha Cold Brew JSON files validate with expected fields', () => {
  const catalog = readJson('public/data/products/catalog.json');
  assert.equal(catalog.length, 4);

  const vanilla = validateProductData(readJson('public/data/products/vanilla-cold-brew.json'));
  assert.equal(vanilla.valid, true);
  assert.equal(vanilla.data.name, 'Daily Brew Vanilla Cold Brew');
  assert.equal(vanilla.data.price, 570);
  assert.equal(vanilla.data.mrp, 650);
  assert.equal(vanilla.data.benefits.length, 3);
  assert.equal(vanilla.data.faqs.length, 4);

  const mocha = validateProductData(readJson('public/data/products/mocha-cold-brew.json'));
  assert.equal(mocha.valid, true);
  assert.equal(mocha.data.name, 'Daily Brew Dark Mocha Cold Brew');
  assert.equal(mocha.data.price, 610);
  assert.equal(mocha.data.mrp, 720);
  assert.equal(mocha.data.benefits.length, 3);
  assert.equal(mocha.data.faqs.length, 4);
});

test('validateProductData rejects empty, invalid prices, and missing fields safely', () => {
  assert.equal(validateProductData(null).valid, false);
  assert.equal(validateProductData({}).valid, false);
  assert.equal(
    validateProductData({ id: 'x', name: 'Test', pack: '200ml', description: 'Desc', price: -10, mrp: 100 }).valid,
    false
  );
  assert.equal(
    validateProductData({ id: 'x', name: 'Test', pack: '200ml', description: 'Desc', price: 600, mrp: 500 }).valid,
    false
  );
});

test('validateProductData supplies fallback image when images array is empty', () => {
  const res = validateProductData({
    id: 'test-brew',
    name: 'Test Brew',
    pack: '200 ml × 6 pack',
    description: 'Smooth test brew.',
    price: 500,
    mrp: 600,
    images: [],
  });
  assert.equal(res.valid, true);
  assert.equal(res.data.images[0].src, FALLBACK_IMAGE_SRC);
});

test('sanitizeQuantity prevents values below 1 and getProductConfigById rejects invalid IDs', () => {
  assert.equal(sanitizeQuantity(0), 1);
  assert.equal(sanitizeQuantity(-4), 1);
  assert.equal(sanitizeQuantity('invalid'), 1);
  assert.equal(sanitizeQuantity(3), 3);
  assert.equal(sanitizeQuantity(99), 20);

  assert.ok(getProductConfigById('classic-cold-brew'));
  assert.ok(getProductConfigById('hazelnut-cold-brew'));
  assert.ok(getProductConfigById('vanilla-cold-brew'));
  assert.ok(getProductConfigById('mocha-cold-brew'));
  assert.equal(getProductConfigById('unknown-product'), null);
  assert.equal(getProductConfigById(''), null);
});

test('Offer config displays within valid dates and hides outside window or when disabled/invalid', () => {
  const offerConfig = readJson('public/data/offer-config.json');

  // Within window (2026-12-10)
  const activeEval = evaluateOfferConfig(offerConfig, new Date('2026-12-10T12:00:00+05:30'));
  assert.equal(activeEval.visible, true);
  assert.equal(activeEval.offer.code, 'BREW15');

  // Before start date
  const beforeEval = evaluateOfferConfig(offerConfig, new Date('2026-11-30T23:59:59+05:30'));
  assert.equal(beforeEval.visible, false);
  assert.equal(beforeEval.reason, 'before_start_date');

  // After end date
  const afterEval = evaluateOfferConfig(offerConfig, new Date('2027-02-01T00:00:00+05:30'));
  assert.equal(afterEval.visible, false);
  assert.equal(afterEval.reason, 'after_end_date');

  // Disabled
  const disabledEval = evaluateOfferConfig(
    { ...offerConfig, enabled: false },
    new Date('2026-12-10T12:00:00+05:30')
  );
  assert.equal(disabledEval.visible, false);
  assert.equal(disabledEval.reason, 'disabled');

  // Invalid dates
  const invalidDateEval = evaluateOfferConfig(
    { ...offerConfig, startDate: 'not-a-date' },
    new Date('2026-12-10T12:00:00+05:30')
  );
  assert.equal(invalidDateEval.visible, false);
  assert.equal(invalidDateEval.reason, 'invalid_dates');

  // Reversed dates (end < start)
  const reversedEval = evaluateOfferConfig(
    {
      ...offerConfig,
      startDate: '2027-01-31T00:00:00+05:30',
      endDate: '2026-12-01T00:00:00+05:30',
    },
    new Date('2026-12-10T12:00:00+05:30')
  );
  assert.equal(reversedEval.visible, false);
  assert.equal(reversedEval.reason, 'end_before_start');

  // Code-less promo (e.g. "Buy 2 get 1 free") works within dates and hides outside dates
  const b2g1Config = {
    enabled: true,
    title: 'Buy 2 Get 1 Free',
    description: 'Buy 2 get 1 free on all Cold Brew 6-packs',
    code: '',
    startDate: '2026-12-01T00:00:00+05:30',
    endDate: '2026-12-31T23:59:59+05:30',
  };
  const b2g1Active = evaluateOfferConfig(b2g1Config, new Date('2026-12-15T10:00:00+05:30'));
  assert.equal(b2g1Active.visible, true);
  assert.equal(b2g1Active.offer.code, '');
  assert.equal(
    evaluateOfferConfig(b2g1Config, new Date('2027-01-01T00:00:00+05:30')).visible,
    false
  );

  // Multi-offer campaign list picks the currently active offer
  const multiEval = evaluateOfferConfig(
    {
      offers: [
        { ...b2g1Config, endDate: '2026-11-30T23:59:59+05:30' },
        offerConfig,
      ],
    },
    new Date('2026-12-10T12:00:00+05:30')
  );
  assert.equal(multiEval.visible, true);
  assert.equal(multiEval.offer.code, 'BREW15');

  // Promo code application & discount math
  const promoOk = applyPromoCode('brew15', 540, multiEval.offer);
  assert.equal(promoOk.valid, true);
  assert.equal(promoOk.discountPercent, 15);
  assert.equal(promoOk.discountAmount, 81);
  assert.equal(promoOk.finalTotal, 459);

  const promoBad = applyPromoCode('WRONG50', 540, multiEval.offer);
  assert.equal(promoBad.valid, false);
  assert.equal(promoBad.discountAmount, 0);
  assert.equal(promoBad.finalTotal, 540);

  const promoExpired = applyPromoCode('BREW15', 540, null);
  assert.equal(promoExpired.valid, false);
  assert.equal(promoExpired.finalTotal, 540);
});
