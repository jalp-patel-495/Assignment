import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function loadProductJson(filename) {
  const raw = fs.readFileSync(
    path.join(rootDir, 'public/data/products', filename),
    'utf8'
  );
  return JSON.parse(raw);
}

test('All reusable JSX components render Classic and Hazelnut products cleanly via Vite SSR', async () => {
  const vite = await createServer({
    root: rootDir,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { validateProductData } = await vite.ssrLoadModule('/src/utils/validators.js');
    const { default: Header } = await vite.ssrLoadModule('/src/components/Header.jsx');
    const { default: Footer } = await vite.ssrLoadModule('/src/components/Footer.jsx');
    const { default: ProductGallery } = await vite.ssrLoadModule('/src/components/ProductGallery.jsx');
    const { default: ProductDetails } = await vite.ssrLoadModule('/src/components/ProductDetails.jsx');
    const { default: Benefits } = await vite.ssrLoadModule('/src/components/Benefits.jsx');
    const { default: Ingredients } = await vite.ssrLoadModule('/src/components/Ingredients.jsx');
    const { default: HowToServe } = await vite.ssrLoadModule('/src/components/HowToServe.jsx');
    const { default: FAQ } = await vite.ssrLoadModule('/src/components/FAQ.jsx');
    const { default: Reviews } = await vite.ssrLoadModule('/src/components/Reviews.jsx');
    const { default: CartDrawer } = await vite.ssrLoadModule('/src/components/CartDrawer.jsx');
    const { default: OrderHistoryDrawer } = await vite.ssrLoadModule('/src/components/OrderHistoryDrawer.jsx');

    const headerHtml = renderToStaticMarkup(
      React.createElement(Header, { cartCount: 2, orderCount: 1, onOpenCart: () => {}, onOpenHistory: () => {} })
    );
    assert.match(headerHtml, /Daily Brew/);
    assert.match(headerHtml, /History/);
    assert.match(headerHtml, /Home/);
    assert.match(headerHtml, /Shop/);
    assert.match(headerHtml, /Our Coffee/);
    assert.match(headerHtml, /About Us/);
    assert.match(headerHtml, /Contact/);

    for (const file of [
      'classic-cold-brew.json',
      'hazelnut-cold-brew.json',
      'vanilla-cold-brew.json',
      'mocha-cold-brew.json',
    ]) {
      const validation = validateProductData(loadProductJson(file));
      assert.equal(validation.valid, true, `${file} must be valid`);
      const product = validation.data;

      const galleryHtml = renderToStaticMarkup(
        React.createElement(ProductGallery, {
          images: product.images,
          productName: product.name,
          discountLabel: product.discountLabel,
          badge: product.badge,
        })
      );
      assert.ok(galleryHtml.includes(product.images[0].src));

      const detailsHtml = renderToStaticMarkup(
        React.createElement(ProductDetails, {
          product,
          quantity: 1,
          onQuantityChange: () => {},
          onAddToCart: () => {},
          onBuyNow: () => {},
          addedFeedback: false,
        })
      );
      assert.ok(detailsHtml.includes(product.name));
      assert.ok(detailsHtml.includes(product.pack));
      assert.ok(detailsHtml.includes(product.discountLabel));

      const benefitsHtml = renderToStaticMarkup(
        React.createElement(Benefits, {
          benefits: product.benefits,
          productName: product.name,
        })
      );
      assert.ok(benefitsHtml.includes(product.benefits[0].title));

      const ingredientsHtml = renderToStaticMarkup(
        React.createElement(Ingredients, { ingredients: product.ingredients })
      );
      assert.ok(ingredientsHtml.includes(product.ingredients.items[0].name));

      const serveHtml = renderToStaticMarkup(
        React.createElement(HowToServe, { steps: product.howToServe })
      );
      const escapedStepTitle = product.howToServe[0].title.replaceAll('&', '&amp;');
      assert.ok(serveHtml.includes(escapedStepTitle));

      const faqHtml = renderToStaticMarkup(
        React.createElement(FAQ, { faqs: product.faqs })
      );
      assert.ok(faqHtml.includes('What is cold brew coffee?'));
      assert.ok(faqHtml.includes('How long does it last after opening?'));
      assert.ok(faqHtml.includes('How should I serve it?'));
      assert.ok(faqHtml.includes('Does it contain caffeine?'));

      const reviewsHtml = renderToStaticMarkup(
        React.createElement(Reviews, { reviews: product.reviews })
      );
      assert.ok(reviewsHtml.includes('Demonstration Content'));
      assert.ok(reviewsHtml.includes(product.reviews.items[0].author));
    }

    const cartHtml = renderToStaticMarkup(
      React.createElement(CartDrawer, {
        isOpen: true,
        items: [
          {
            id: 'classic-cold-brew',
            name: 'Daily Brew Classic Cold Brew',
            pack: '200 ml × 6 pack',
            price: 540,
            mrp: 600,
            currency: '₹',
            image: '/images/classic-can-hero.jpg',
            quantity: 2,
          },
        ],
        activeOffer: { code: 'BREW15', description: 'Flat 15% OFF on your order' },
        onClose: () => {},
        onUpdateQty: () => {},
        onRemoveItem: () => {},
        onClearCart: () => {},
        onPlaceDemoOrder: () => {},
      })
    );
    assert.ok(cartHtml.includes('BREW15'));
    assert.ok(cartHtml.includes('1,080'));

    const historyHtml = renderToStaticMarkup(
      React.createElement(OrderHistoryDrawer, {
        isOpen: true,
        orders: [
          {
            reference: 'DB-998877',
            orderedAt: '2026-12-13T10:00:00+05:30',
            estimatedDelivery: 'Mon, 14 Dec',
            deliveryStageIndex: 1,
            itemCount: 1,
            total: 540,
            paymentSummary: 'Cash on Delivery (Pay at doorstep)',
            address: {
              fullName: 'Aarav Mehta',
              phone: '9876543210',
              street: '402 Maple Residency',
              city: 'Bengaluru',
              state: 'Karnataka',
              pincode: '560038',
            },
            items: [
              {
                id: 'classic-cold-brew',
                name: 'Daily Brew Classic Cold Brew',
                pack: '200 ml × 6 pack',
                price: 540,
                currency: '₹',
                image: '/images/classic-can-hero.jpg',
                quantity: 1,
              },
            ],
          },
        ],
        onClose: () => {},
        onAdvanceDelivery: () => {},
        onClearHistory: () => {},
      })
    );
    assert.ok(historyHtml.includes('DB-998877'));
    assert.ok(historyHtml.includes('Brewed &amp; Chilled Pack'));

    const footerHtml = renderToStaticMarkup(
      React.createElement(Footer, {
        selectedProductId: 'classic-cold-brew',
        onSelectProduct: () => {},
      })
    );
    assert.ok(footerHtml.includes('Daily Brew'));
  } finally {
    await vite.close();
  }
});
