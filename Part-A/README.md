# Daily Brew — Dynamic Cold Brew E-Commerce Product Page

> **Gutbasket Associate Software Engineer Internship — Part A**  
> A responsive, JSON-driven React + Vite product page template and time-gated promotional offer banner for the fictional specialty coffee brand **Daily Brew**.

---

## 1. Project Introduction

**Daily Brew** is a modern specialty coffee storefront built to showcase ready-to-drink cold brew 6-packs (`200 ml × 6 pack`). Rather than duplicating page markup for every SKU, the storefront uses a single reusable React product template (`ProductPage.jsx`) that fetches, validates, and renders product configurations from external JSON files, paired with a date-aware promotional banner controlled entirely through `public/data/offer-config.json`.

---

## 2. Problem Statement

E-commerce teams frequently maintain separate hardcoded pages for each flavor or SKU and manually deploy code changes whenever seasonal promotions start or expire. That workflow introduces copy-paste bugs, stale pricing, and missed campaign turn-offs.

This project solves both problems by:
1. **Separating product data from UI templates** via validated JSON schemas (`public/data/products/*.json`), so adding or updating a SKU requires zero component edits.
2. **Automating promotional banner visibility** via `public/data/offer-config.json`, validating `enabled`, `startDate`, and `endDate` dynamically against the user's current timestamp.

---

## 3. Features

- **Reusable Product Template (`ProductPage.jsx`)**: Dynamically loads `catalog.json` and switches across **4 Cold Brew SKUs**:
  1. **Daily Brew Classic Cold Brew** (`₹540`, MRP `₹600`, `10% OFF`)
  2. **Daily Brew Hazelnut Cold Brew** (`₹595`, MRP `₹700`, `15% OFF`)
  3. **Daily Brew Vanilla Cold Brew** (`₹570`, MRP `₹650`, `12% OFF`)
  4. **Daily Brew Dark Mocha Cold Brew** (`₹610`, MRP `₹720`, `15% OFF`)
- **JSON-Driven Offer Banner (`OfferBanner.jsx`)**: Displays offer title, discount message, and coupon code (`BREW15`) with one-click copy + clipboard fallback, automatically hiding outside `[startDate, endDate]`, when `enabled` is `false`, or when dates are malformed.
- **Interactive Product Gallery (`ProductGallery.jsx`)**: Multi-angle image switching with hover zoom and automatic `onError` SVG fallback (`/images/coffee-fallback.svg`).
- **Purchase & Demo Cart Experience (`ProductDetails.jsx`, `CartDrawer.jsx`, `CartButton.jsx`)**:
  - Quantity stepper clamped safely (`1`–`20`)
  - `Add to Cart` with live header badge updates and confirmation feedback
  - `Buy Now` opening a functional **Demo Order** drawer (no fake payment processing or card collection)
- **Complete Product Storytelling**:
  - Three tailored product benefits (`Benefits.jsx`)
  - Full ingredients list, dietary tags, and nutrition facts (`Ingredients.jsx`)
  - Three-step serving guide (`HowToServe.jsx`)
  - Accessible four-item FAQ accordion (`FAQ.jsx`)
  - Customer reviews section clearly labeled as **Sample Demonstration Content** (`Reviews.jsx`)
- **Defensive Error Handling**: Handles missing JSON files, malformed JSON syntax, invalid prices/MRPs, empty product payloads, missing images, quantity `< 1`, and invalid `?product=` URL parameters with recovery actions.
- **Mobile-First Responsive Design**: Tailored CSS grid/flexbox layouts for `375px` mobile, `768px` tablet, `1024px` laptop, and `1440px` desktop with a touch-friendly mobile navigation drawer (`Header.jsx`).

---

## 4. Technology Stack

- **Framework**: React 19 (`react`, `react-dom`)
- **Build Tool**: Vite 8 (`vite`, `@vitejs/plugin-react`)
- **Language**: JavaScript (ES Modules), HTML5, CSS3 (Custom Properties)
- **Icons**: `lucide-react`
- **Data Format**: Static JSON served from `public/data/`
- **Testing & Linting**: Node.js built-in test runner (`node --test`) with Vite SSR component rendering, and `oxlint`

---

## 5. Folder Structure

```text
Part A/
├── public/
│   ├── favicon.svg
│   ├── data/
│   │   ├── offer-config.json
│   │   └── products/
│   │       ├── catalog.json
│   │       ├── classic-cold-brew.json
│   │       ├── hazelnut-cold-brew.json
│   │       ├── mocha-cold-brew.json
│   │       └── vanilla-cold-brew.json
│   └── images/
│       ├── classic-can-hero.jpg
│       ├── classic-can-pack.jpg
│       ├── classic-can-pour.jpg
│       ├── coffee-fallback.svg
│       ├── hazelnut-cream-hero.jpg
│       ├── hazelnut-walnut-pack-v2.jpg
│       ├── hazelnut-walnut-pour.jpg
│       ├── mocha-hero.jpg
│       ├── mocha-pack.jpg
│       ├── mocha-pour.jpg
│       ├── vanilla-hero.jpg
│       ├── vanilla-pack.jpg
│       └── vanilla-pour.jpg
├── src/
│   ├── components/
│   │   ├── Benefits.jsx
│   │   ├── CartButton.jsx
│   │   ├── CartDrawer.jsx
│   │   ├── FAQ.jsx
│   │   ├── Footer.jsx
│   │   ├── Header.jsx
│   │   ├── HowToServe.jsx
│   │   ├── Ingredients.jsx
│   │   ├── OfferBanner.jsx
│   │   ├── ProductDetails.jsx
│   │   ├── ProductGallery.jsx
│   │   ├── ProductPage.jsx
│   │   └── Reviews.jsx
│   ├── utils/
│   │   ├── offerUtils.js
│   │   └── validators.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── tests/
│   ├── render.test.mjs
│   └── validation.test.mjs
├── index.html
├── package.json
└── README.md
```

---

## 6. Installation Steps

1. Ensure **Node.js 20+** and **npm** are installed.
2. Navigate to the project folder:
   ```bash
   cd "Part A"
   ```
3. Install dependencies:
   ```bash
   npm install
   ```

---

## 7. How to Run

- **Start development server**:
  ```bash
  npm run dev
  ```
  Open `http://localhost:5173/` in your browser. You can also deep-link directly to a flavor via `?product=classic-cold-brew` or `?product=hazelnut-cold-brew`.
- **Run unit & SSR component tests**:
  ```bash
  npm test
  ```
- **Run linter**:
  ```bash
  npm run lint
  ```
- **Build for production & preview**:
  ```bash
  npm run build
  npm run preview
  ```

---

## 8. How JSON Product Loading Works

1. `SUPPORTED_PRODUCTS` in `src/utils/validators.js` maps allowed product IDs (`classic-cold-brew`, `hazelnut-cold-brew`) to their JSON paths under `/data/products/`.
2. When a user selects a flavor (or visits `?product=<id>`), `ProductPage.jsx` aborts any in-flight request, resets quantity to `1`, and fetches the JSON file with `cache: 'no-store'`.
3. The fetched payload passes through `validateProductData(raw)`:
   - Verifies required strings (`id`, `name`, `pack`, `description`).
   - Validates numeric `price > 0` and `mrp >= price`.
   - Computes fallback discount labels when omitted and injects `/images/coffee-fallback.svg` if `images` is empty.
   - Filters malformed benefit, FAQ, ingredient, serving-step, or review entries.
4. If the product ID is unknown, the JSON file is missing (404), syntax is invalid, or schema validation fails, `ProductPage.jsx` renders a user-friendly error panel with **Retry Loading** and **Load Classic Cold Brew** recovery buttons.

---

## 9. How Offer Configuration Works

`OfferBanner.jsx` fetches `public/data/offer-config.json` and delegates evaluation to `evaluateOfferConfig(config, new Date())` in `src/utils/offerUtils.js`:

```json
{
  "enabled": true,
  "title": "Special Coffee Offer",
  "description": "Flat 15% OFF on your order",
  "code": "BREW15",
  "startDate": "2026-12-01T00:00:00+05:30",
  "endDate": "2027-01-31T23:59:59+05:30"
}
```

Visibility rules enforced without hardcoded dates:
- Returns hidden if config is missing, malformed, or `enabled !== true`.
- Supports both coupon-code promos (e.g., `"Flat 15% OFF on your order"` with `"code": "BREW15"`) and code-less promos (e.g., `"Buy 2 Get 1 Free"` with `"code": ""`), as well as an `{ "offers": [...] }` array to schedule multiple campaigns.
- Parses ISO timestamps safely; returns hidden if either date is invalid (`NaN`) or `endDate < startDate`.
- Compares current time against `[startDate, endDate]`, hiding automatically before `startDate` and after `endDate`, and schedules live timers to show/hide automatically if a boundary timestamp passes while the page is open.

---

## 10. Visual Assets & Screenshots

High-resolution studio product assets generated for the storefront are located in `public/images/`:

| Classic Cold Brew | Hazelnut Cold Brew |
| --- | --- |
| ![Classic Cold Brew Can](public/images/classic-can-hero.jpg) | ![Hazelnut Cold Brew Bottle](public/images/hazelnut-cream-hero.jpg) |
| ![Classic 6-Pack Cans](public/images/classic-can-pack.jpg) | ![Hazelnut 6-Pack](public/images/hazelnut-walnut-pack-v2.jpg) |
| ![Vanilla Cold Brew Can](public/images/vanilla-hero.jpg) | ![Dark Mocha Cold Brew Can](public/images/mocha-hero.jpg) |

> **Note on Live Browser Screenshots**: Automated Chrome DevTools screenshot capture could not run in this environment because Chrome remote debugging was not active (`DevToolsActivePort` not found). You can inspect and capture live screenshots across `375px`, `768px`, `1024px`, and `1440px` using Chrome DevTools Device Toolbar after running `npm run dev`.

---

## 11. Testing Results

Automated checks verified after the final code edit:

| Check | Command | Result | Scope Covered |
| --- | --- | --- | --- |
| **JSON & Offer Validation** | `npm test` (`tests/validation.test.mjs`) | **6 / 6 Passed** | Classic & Hazelnut JSON schemas, invalid prices/MRPs, empty images fallback, quantity `< 1`, invalid product ID, offer active/before/after/disabled/invalid/reversed date cases, code-less `Buy 2 Get 1 Free`, and multi-offer scheduling |
| **Checkout & Payment Validation** | `npm test` (`tests/checkout.test.mjs`) | **3 / 3 Passed** | Delivery address validation, Card (demo), NetBanking (bank + 9–18 digit account), and Cash on Delivery rules |
| **Component SSR Rendering** | `npm test` (`tests/render.test.mjs`) | **1 / 1 Passed** | Full Vite SSR rendering of `Header`, `ProductGallery`, `ProductDetails`, `Benefits`, `Ingredients`, `HowToServe`, `FAQ`, `Reviews`, `CartDrawer`, and `Footer` across both products |
| **Static Lint** | `npm run lint` (`oxlint`) | **0 Warnings, 0 Errors** | All 22 project source/test files |
| **Production Bundle** | `npm run build` (`vite build`) | **Passed (2.21 s)** | Compiled `dist/index.html`, CSS, and JS bundles cleanly |

> **Browser Verification Gap**: Interactive browser testing via the automated Chrome DevTools subagent could not connect because Chrome was not running with remote debugging enabled (`ENOENT: DevToolsActivePort`). Responsive CSS rules (`375px`–`1440px`), `overflow-x: hidden`, and component markup were verified via code inspection and Vite SSR tests, while live visual inspection in Chrome should be performed during local demo review.

---

## 12. Safe Release Strategy

To deploy updates to this product page safely on a live e-commerce store:

1. **Preview Environment First**: Deploy every pull request to an isolated staging/preview URL (e.g., Vercel/Netlify preview deployments) using production-like JSON configs before merging to `main`.
2. **Automated Pre-Release Testing**: Run CI checks (`npm test`, `npm run lint`, `npm run build`) plus responsive smoke tests at `375px`, `768px`, `1024px`, and `1440px` before promoting a build.
3. **Product JSON Schema Validation**: Validate all `public/data/products/*.json` changes in CI (`validateProductData`) to block missing fields, broken price/MRP ratios (`price > mrp`), or empty descriptions prior to deployment.
4. **Offer Date & Timezone Verification**: Always specify explicit timezone offsets in `offer-config.json` (e.g., `+05:30` for IST) and verify `evaluateOfferConfig()` behavior against boundary timestamps (`startDate - 1s`, `startDate`, `endDate`, `endDate + 1s`) before publishing a campaign.
5. **Instant Rollback Strategy**:
   - **Data/Offer Rollback**: Because offers and product copy live in JSON files, a faulty promotion can be disabled in seconds by setting `"enabled": false` in `offer-config.json` or reverting the JSON commit without rebuilding React components.
   - **Code Rollback**: Tag each production release and keep immutable build artifacts so traffic can be shifted back to the previous known-good deployment immediately if a runtime regression is detected.

---

## 13. Future Improvements

- Persist cart state in `localStorage` with cross-tab synchronization.
- Apply active promo codes (`BREW15`) directly to live subtotal calculations inside `CartDrawer.jsx`.
- Add URL-driven `?offerPreviewDate=` staging mode gated behind non-production environments for marketing QA previews.
- Add end-to-end Playwright tests covering live DOM interactions and visual regression snapshots.
