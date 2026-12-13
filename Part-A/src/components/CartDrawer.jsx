import { useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  Landmark,
  MapPin,
  Minus,
  Plus,
  ShieldAlert,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { FALLBACK_IMAGE_SRC, formatPrice } from '../utils/validators';
import { applyPromoCode } from '../utils/offerUtils';
import {
  PAYMENT_METHODS,
  SUPPORTED_BANKS,
  formatCardExpiry,
  formatCardNumber,
  validateCheckoutForm,
} from '../utils/checkoutValidation';

const INITIAL_ADDRESS = {
  fullName: '',
  phone: '',
  street: '',
  city: '',
  state: '',
  pincode: '',
};

const INITIAL_PAYMENT_DETAILS = {
  cardHolder: '',
  cardNumber: '',
  cardExpiry: '',
  cardCvv: '',
  bankName: '',
  accountNumber: '',
};

const PAYMENT_ICON_MAP = {
  card: CreditCard,
  netbanking: Landmark,
  cod: Banknote,
};

export default function CartDrawer({
  isOpen,
  items = [],
  activeOffer = null,
  demoOrderPlaced = null,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onPlaceDemoOrder,
  onOpenOrderHistory,
}) {
  const [step, setStep] = useState('cart');
  const [address, setAddress] = useState(INITIAL_ADDRESS);
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [paymentDetails, setPaymentDetails] = useState(INITIAL_PAYMENT_DETAILS);
  const [errors, setErrors] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [promoFeedback, setPromoFeedback] = useState('');

  if (!isOpen) {
    return null;
  }

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalMrp = items.reduce((sum, item) => sum + item.mrp * item.quantity, 0);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const promoResult =
    appliedPromoCode && activeOffer
      ? applyPromoCode(appliedPromoCode, subtotal, activeOffer)
      : { valid: false, code: '', discountPercent: 0, discountAmount: 0, finalTotal: subtotal };
  const discountAmount = promoResult.valid ? promoResult.discountAmount : 0;
  const finalTotal = Math.max(0, subtotal - discountAmount);

  const handleDrawerClose = () => {
    setStep('cart');
    setErrors({});
    setSubmitAttempted(false);
    setPromoFeedback('');
    onClose();
  };

  const handleApplyPromo = (codeOverride) => {
    const candidate = typeof codeOverride === 'string' ? codeOverride : promoInput;
    const evaluation = applyPromoCode(candidate, subtotal, activeOffer);
    if (!evaluation.valid) {
      setPromoFeedback(evaluation.error);
      return;
    }
    setPromoInput(evaluation.code);
    setAppliedPromoCode(evaluation.code);
    setPromoFeedback('');
  };

  const handleRemovePromo = () => {
    setAppliedPromoCode('');
    setPromoInput('');
    setPromoFeedback('');
  };

  const handleAddressChange = (field, value) => {
    const nextValue =
      field === 'phone'
        ? value.replace(/\D/g, '').slice(0, 10)
        : field === 'pincode'
          ? value.replace(/\D/g, '').slice(0, 6)
          : value;

    const nextAddress = { ...address, [field]: nextValue };
    setAddress(nextAddress);

    if (submitAttempted) {
      const check = validateCheckoutForm({
        address: nextAddress,
        paymentMethod,
        paymentDetails,
      });
      setErrors(check.errors);
    }
  };

  const handlePaymentDetailChange = (field, value) => {
    let formatted = value;
    if (field === 'cardNumber') {
      formatted = formatCardNumber(value);
    } else if (field === 'cardExpiry') {
      formatted = formatCardExpiry(value);
    } else if (field === 'cardCvv') {
      formatted = value.replace(/\D/g, '').slice(0, 4);
    } else if (field === 'accountNumber') {
      formatted = value.replace(/\D/g, '').slice(0, 18);
    }

    const nextDetails = { ...paymentDetails, [field]: formatted };
    setPaymentDetails(nextDetails);

    if (submitAttempted) {
      const check = validateCheckoutForm({
        address,
        paymentMethod,
        paymentDetails: nextDetails,
      });
      setErrors(check.errors);
    }
  };

  const handleMethodSelect = (methodId) => {
    setPaymentMethod(methodId);
    if (submitAttempted) {
      const check = validateCheckoutForm({
        address,
        paymentMethod: methodId,
        paymentDetails,
      });
      setErrors(check.errors);
    } else {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.cardHolder;
        delete next.cardNumber;
        delete next.cardExpiry;
        delete next.cardCvv;
        delete next.bankName;
        delete next.accountNumber;
        delete next.paymentMethod;
        return next;
      });
    }
  };

  const handleFillSampleCard = () => {
    const sampleDetails = {
      ...paymentDetails,
      cardHolder: address.fullName.trim() || 'Daily Brew Demo User',
      cardNumber: '4242 4242 4242 4242',
      cardExpiry: '12/29',
      cardCvv: '123',
    };
    setPaymentDetails(sampleDetails);
    if (submitAttempted) {
      const check = validateCheckoutForm({
        address,
        paymentMethod,
        paymentDetails: sampleDetails,
      });
      setErrors(check.errors);
    }
  };

  const handleFillSampleAccount = () => {
    const sampleDetails = {
      ...paymentDetails,
      bankName: paymentDetails.bankName || SUPPORTED_BANKS[0],
      accountNumber: '123456789012',
    };
    setPaymentDetails(sampleDetails);
    if (submitAttempted) {
      const check = validateCheckoutForm({
        address,
        paymentMethod,
        paymentDetails: sampleDetails,
      });
      setErrors(check.errors);
    }
  };

  const handleConfirmOrder = (event) => {
    event.preventDefault();
    setSubmitAttempted(true);

    const validation = validateCheckoutForm({
      address,
      paymentMethod,
      paymentDetails,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitAttempted(false);
    setStep('cart');
    setAppliedPromoCode('');
    setPromoInput('');
    setPromoFeedback('');
    onPlaceDemoOrder({
      address: validation.cleanedAddress,
      paymentMethod,
      paymentSummary: validation.paymentSummary,
      appliedPromoCode: promoResult.valid ? promoResult.code : null,
      discountAmount,
    });
  };

  const isCheckoutView = !demoOrderPlaced && items.length > 0 && step === 'checkout';

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart and Demo Checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDrawerClose();
      }}
    >
      <aside className="cart-drawer">
        <div className="cart-drawer-header">
          <div className="cart-drawer-title-group">
            {isCheckoutView ? (
              <button
                type="button"
                className="drawer-back-btn"
                onClick={() => setStep('cart')}
                aria-label="Back to cart"
              >
                <ArrowLeft size={18} />
              </button>
            ) : (
              <ShoppingBag size={20} aria-hidden="true" />
            )}
            <h2>
              {demoOrderPlaced
                ? 'Order Confirmation'
                : isCheckoutView
                  ? 'Delivery & Payment'
                  : `Your Brew Cart (${totalCount})`}
            </h2>
          </div>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={handleDrawerClose}
            aria-label="Close cart"
          >
            <X size={20} />
          </button>
        </div>

        <div className="cart-drawer-body">
          {demoOrderPlaced ? (
            <div className="demo-order-success" aria-live="polite">
              <div className="payment-success-anim" aria-hidden="true">
                <span className="success-ring" />
                <span className="success-spark spark-1" />
                <span className="success-spark spark-2" />
                <span className="success-spark spark-3" />
                <span className="success-spark spark-4" />
                <svg className="success-checkmark" viewBox="0 0 52 52">
                  <circle
                    className="success-check-circle"
                    cx="26"
                    cy="26"
                    r="23"
                    fill="none"
                  />
                  <path
                    className="success-check-path"
                    fill="none"
                    d="M15 27.5l7.2 7.2L37.5 18.5"
                  />
                </svg>
              </div>

              <span className="payment-success-badge">
                {demoOrderPlaced.paymentMethod === 'cod'
                  ? 'Order Confirmed (COD)'
                  : 'Payment Successful (Demo)'}
              </span>
              <h3>
                {demoOrderPlaced.paymentMethod === 'cod'
                  ? 'Demo Order Recorded'
                  : `${formatPrice(demoOrderPlaced.total)} Paid Successfully`}
              </h3>
              <p className="demo-order-ref">
                Reference: <strong>{demoOrderPlaced.reference}</strong>
              </p>
              <p className="demo-order-note">
                This is a functional frontend demonstration for Daily Brew. No real
                payment was processed.
              </p>

              <div className="demo-order-summary">
                <div>
                  <span>Items Ordered</span>
                  <strong>{demoOrderPlaced.itemCount} pack(s)</strong>
                </div>
                {demoOrderPlaced.discountAmount > 0 && (
                  <>
                    <div>
                      <span>Order Subtotal</span>
                      <span>{formatPrice(demoOrderPlaced.subtotal)}</span>
                    </div>
                    <div className="demo-discount-line">
                      <span>Promo Discount ({demoOrderPlaced.promoCode})</span>
                      <strong>−{formatPrice(demoOrderPlaced.discountAmount)}</strong>
                    </div>
                  </>
                )}
                <div>
                  <span>Total {demoOrderPlaced.paymentMethod === 'cod' ? 'Payable' : 'Paid'}</span>
                  <strong>{formatPrice(demoOrderPlaced.total)}</strong>
                </div>
                {demoOrderPlaced.paymentSummary && (
                  <div>
                    <span>Payment Method</span>
                    <strong>{demoOrderPlaced.paymentSummary}</strong>
                  </div>
                )}
              </div>

              {demoOrderPlaced.address && (
                <div className="demo-shipping-card">
                  <div className="demo-shipping-title">
                    <MapPin size={15} aria-hidden="true" />
                    <span>Sending This Order To</span>
                  </div>
                  <p className="demo-shipping-name">
                    {demoOrderPlaced.address.fullName} • {demoOrderPlaced.address.phone}
                  </p>
                  <p className="demo-shipping-lines">
                    {demoOrderPlaced.address.street}, {demoOrderPlaced.address.city},{' '}
                    {demoOrderPlaced.address.state} – {demoOrderPlaced.address.pincode}
                  </p>
                </div>
              )}

              <div className="demo-success-actions">
                {typeof onOpenOrderHistory === 'function' && (
                  <button
                    type="button"
                    className="btn btn-primary btn-full"
                    onClick={onOpenOrderHistory}
                  >
                    Track Order Booking &amp; Delivery
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-full"
                  onClick={handleDrawerClose}
                >
                  Continue Exploring Daily Brew
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="cart-empty-state">
              <ShoppingBag size={38} strokeWidth={1.6} aria-hidden="true" />
              <h3>Your cart is empty</h3>
              <p>
                Add a 6-pack of Classic or Hazelnut Cold Brew to preview the cart
                experience.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleDrawerClose}
              >
                Browse Cold Brew
              </button>
            </div>
          ) : isCheckoutView ? (
            <form
              id="demo-checkout-form"
              className="checkout-form"
              onSubmit={handleConfirmOrder}
              noValidate
            >
              <div className="checkout-section">
                <div className="checkout-section-head">
                  <MapPin size={16} aria-hidden="true" />
                  <h3>Delivery Address</h3>
                </div>
                <p className="checkout-section-hint">
                  Enter where we should send this demo order.
                </p>

                <div className="form-field">
                  <label htmlFor="chk-fullname">Full Name *</label>
                  <input
                    id="chk-fullname"
                    type="text"
                    placeholder="e.g. Aarav Mehta"
                    value={address.fullName}
                    onChange={(e) => handleAddressChange('fullName', e.target.value)}
                    aria-invalid={Boolean(errors.fullName)}
                  />
                  {errors.fullName && (
                    <span className="field-error" role="alert">
                      {errors.fullName}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="chk-phone">Mobile Number (10 digits) *</label>
                  <input
                    id="chk-phone"
                    type="tel"
                    inputMode="numeric"
                    placeholder="e.g. 9876543210"
                    value={address.phone}
                    onChange={(e) => handleAddressChange('phone', e.target.value)}
                    aria-invalid={Boolean(errors.phone)}
                  />
                  {errors.phone && (
                    <span className="field-error" role="alert">
                      {errors.phone}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="chk-street">Flat, House No., Street &amp; Area *</label>
                  <textarea
                    id="chk-street"
                    rows={2}
                    placeholder="e.g. 402 Maple Residency, 12th Main Indiranagar"
                    value={address.street}
                    onChange={(e) => handleAddressChange('street', e.target.value)}
                    aria-invalid={Boolean(errors.street)}
                  />
                  {errors.street && (
                    <span className="field-error" role="alert">
                      {errors.street}
                    </span>
                  )}
                </div>

                <div className="form-row-2">
                  <div className="form-field">
                    <label htmlFor="chk-city">City *</label>
                    <input
                      id="chk-city"
                      type="text"
                      placeholder="Bengaluru"
                      value={address.city}
                      onChange={(e) => handleAddressChange('city', e.target.value)}
                      aria-invalid={Boolean(errors.city)}
                    />
                    {errors.city && (
                      <span className="field-error" role="alert">
                        {errors.city}
                      </span>
                    )}
                  </div>

                  <div className="form-field">
                    <label htmlFor="chk-state">State *</label>
                    <input
                      id="chk-state"
                      type="text"
                      placeholder="Karnataka"
                      value={address.state}
                      onChange={(e) => handleAddressChange('state', e.target.value)}
                      aria-invalid={Boolean(errors.state)}
                    />
                    {errors.state && (
                      <span className="field-error" role="alert">
                        {errors.state}
                      </span>
                    )}
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="chk-pincode">PIN Code (6 digits) *</label>
                  <input
                    id="chk-pincode"
                    type="text"
                    inputMode="numeric"
                    placeholder="560038"
                    value={address.pincode}
                    onChange={(e) => handleAddressChange('pincode', e.target.value)}
                    aria-invalid={Boolean(errors.pincode)}
                  />
                  {errors.pincode && (
                    <span className="field-error" role="alert">
                      {errors.pincode}
                    </span>
                  )}
                </div>
              </div>

              <div className="checkout-section">
                <div className="checkout-section-head">
                  <Tag size={16} aria-hidden="true" />
                  <h3>Promo Code &amp; Offer Discount</h3>
                </div>

                {promoResult.valid ? (
                  <div className="promo-applied-box">
                    <div className="promo-applied-info">
                      <CheckCircle2 size={16} aria-hidden="true" />
                      <span>
                        <strong>{promoResult.code}</strong> applied ({promoResult.discountPercent}% OFF • −{formatPrice(discountAmount)})
                      </span>
                    </div>
                    <button
                      type="button"
                      className="promo-remove-btn"
                      onClick={handleRemovePromo}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="promo-input-row">
                      <input
                        type="text"
                        className="promo-code-input"
                        placeholder={
                          activeOffer?.code
                            ? `Enter promo code (e.g. ${activeOffer.code})`
                            : 'Enter promo code'
                        }
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value.toUpperCase());
                          if (promoFeedback) setPromoFeedback('');
                        }}
                        aria-label="Promo code"
                      />
                      <button
                        type="button"
                        className="btn btn-accent promo-apply-btn"
                        onClick={() => handleApplyPromo()}
                      >
                        Apply
                      </button>
                    </div>

                    {promoFeedback && (
                      <span className="field-error" role="alert">
                        {promoFeedback}
                      </span>
                    )}

                    {activeOffer?.code && (
                      <div className="promo-hint-row">
                        <span>
                          Active Offer: <strong>{activeOffer.code}</strong> ({activeOffer.description})
                        </span>
                        <button
                          type="button"
                          className="sample-fill-btn"
                          onClick={() => handleApplyPromo(activeOffer.code)}
                        >
                          Apply {activeOffer.code}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="checkout-section">
                <div className="checkout-section-head">
                  <CreditCard size={16} aria-hidden="true" />
                  <h3>How Would You Like to Pay?</h3>
                </div>

                <div className="demo-payment-banner" role="note">
                  <ShieldAlert size={15} aria-hidden="true" />
                  <span>
                    <strong>Demo Mode Only:</strong> Do not enter real card or bank
                    credentials. No payment is processed.
                  </span>
                </div>

                <div className="payment-methods-list" role="radiogroup" aria-label="Payment method">
                  {PAYMENT_METHODS.map((method) => {
                    const Icon = PAYMENT_ICON_MAP[method.id] || CreditCard;
                    const isSelected = paymentMethod === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`payment-option-card ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => handleMethodSelect(method.id)}
                      >
                        <span className="payment-option-icon" aria-hidden="true">
                          <Icon size={18} />
                        </span>
                        <span className="payment-option-text">
                          <strong>{method.label}</strong>
                          <span>{method.subtitle}</span>
                        </span>
                        <span className="payment-radio-dot" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
                {errors.paymentMethod && (
                  <span className="field-error" role="alert">
                    {errors.paymentMethod}
                  </span>
                )}

                {paymentMethod === 'card' && (
                  <div className="payment-subpanel">
                    <div className="payment-subpanel-top">
                      <span>Demo Card Validation</span>
                      <button
                        type="button"
                        className="sample-fill-btn"
                        onClick={handleFillSampleCard}
                      >
                        Use Sample Test Card
                      </button>
                    </div>

                    <div className="form-field">
                      <label htmlFor="chk-cardholder">Name on Card *</label>
                      <input
                        id="chk-cardholder"
                        type="text"
                        placeholder="Demo Cardholder"
                        value={paymentDetails.cardHolder}
                        onChange={(e) =>
                          handlePaymentDetailChange('cardHolder', e.target.value)
                        }
                        aria-invalid={Boolean(errors.cardHolder)}
                      />
                      {errors.cardHolder && (
                        <span className="field-error" role="alert">
                          {errors.cardHolder}
                        </span>
                      )}
                    </div>

                    <div className="form-field">
                      <label htmlFor="chk-cardnum">16-Digit Demo Card Number *</label>
                      <input
                        id="chk-cardnum"
                        type="text"
                        inputMode="numeric"
                        placeholder="4242 4242 4242 4242"
                        value={paymentDetails.cardNumber}
                        onChange={(e) =>
                          handlePaymentDetailChange('cardNumber', e.target.value)
                        }
                        aria-invalid={Boolean(errors.cardNumber)}
                      />
                      {errors.cardNumber && (
                        <span className="field-error" role="alert">
                          {errors.cardNumber}
                        </span>
                      )}
                    </div>

                    <div className="form-row-2">
                      <div className="form-field">
                        <label htmlFor="chk-expiry">Expiry (MM/YY) *</label>
                        <input
                          id="chk-expiry"
                          type="text"
                          inputMode="numeric"
                          placeholder="12/29"
                          value={paymentDetails.cardExpiry}
                          onChange={(e) =>
                            handlePaymentDetailChange('cardExpiry', e.target.value)
                          }
                          aria-invalid={Boolean(errors.cardExpiry)}
                        />
                        {errors.cardExpiry && (
                          <span className="field-error" role="alert">
                            {errors.cardExpiry}
                          </span>
                        )}
                      </div>

                      <div className="form-field">
                        <label htmlFor="chk-cvv">Demo CVV *</label>
                        <input
                          id="chk-cvv"
                          type="password"
                          inputMode="numeric"
                          placeholder="123"
                          value={paymentDetails.cardCvv}
                          onChange={(e) =>
                            handlePaymentDetailChange('cardCvv', e.target.value)
                          }
                          aria-invalid={Boolean(errors.cardCvv)}
                        />
                        {errors.cardCvv && (
                          <span className="field-error" role="alert">
                            {errors.cardCvv}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {paymentMethod === 'netbanking' && (
                  <div className="payment-subpanel">
                    <div className="payment-subpanel-top">
                      <span>Demo NetBanking Details</span>
                      <button
                        type="button"
                        className="sample-fill-btn"
                        onClick={handleFillSampleAccount}
                      >
                        Use Sample Account
                      </button>
                    </div>

                    <div className="form-field">
                      <label htmlFor="chk-bank">Select Bank (Demo) *</label>
                      <select
                        id="chk-bank"
                        value={paymentDetails.bankName}
                        onChange={(e) =>
                          handlePaymentDetailChange('bankName', e.target.value)
                        }
                        aria-invalid={Boolean(errors.bankName)}
                      >
                        <option value="">-- Choose your bank --</option>
                        {SUPPORTED_BANKS.map((bank) => (
                          <option key={bank} value={bank}>
                            {bank}
                          </option>
                        ))}
                      </select>
                      {errors.bankName && (
                        <span className="field-error" role="alert">
                          {errors.bankName}
                        </span>
                      )}
                    </div>

                    <div className="form-field">
                      <label htmlFor="chk-account">Demo Account Number (9–18 digits) *</label>
                      <input
                        id="chk-account"
                        type="text"
                        inputMode="numeric"
                        placeholder="e.g. 123456789012"
                        value={paymentDetails.accountNumber}
                        onChange={(e) =>
                          handlePaymentDetailChange('accountNumber', e.target.value)
                        }
                        aria-invalid={Boolean(errors.accountNumber)}
                      />
                      {errors.accountNumber && (
                        <span className="field-error" role="alert">
                          {errors.accountNumber}
                        </span>
                      )}
                    </div>

                    <div className="netbanking-pay-summary">
                      <span>Payable Amount</span>
                      <strong>{formatPrice(finalTotal)}</strong>
                    </div>

                    <p className="payment-sub-note">
                      Simulated NetBanking confirmation only — do not enter real bank
                      account numbers.
                    </p>
                  </div>
                )}

                {paymentMethod === 'cod' && (
                  <div className="payment-subpanel">
                    <p className="payment-sub-note">
                      Pay <strong>{formatPrice(finalTotal)}</strong> via cash or UPI when your
                      chilled Daily Brew pack arrives at your doorstep.
                    </p>
                  </div>
                )}
              </div>

              {submitAttempted && Object.keys(errors).length > 0 && (
                <div className="checkout-error-summary" role="alert">
                  Please fix the highlighted fields above before confirming your demo order.
                </div>
              )}
            </form>
          ) : (
            <ul className="cart-items-list">
              {items.map((item) => (
                <li key={item.id} className="cart-item-card">
                  <img
                    src={item.image || FALLBACK_IMAGE_SRC}
                    alt={item.name}
                    className="cart-item-img"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_IMAGE_SRC;
                    }}
                  />
                  <div className="cart-item-info">
                    <div className="cart-item-top">
                      <div>
                        <h3 className="cart-item-name">{item.name}</h3>
                        <p className="cart-item-pack">{item.pack}</p>
                      </div>
                      <button
                        type="button"
                        className="cart-remove-btn"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.name} from cart`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="cart-item-bottom">
                      <div className="cart-qty-mini">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus size={14} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                          disabled={item.quantity >= 20}
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus size={14} />
                        </button>
                      </div>

                      <div className="cart-item-price">
                        <strong>
                          {formatPrice(item.price * item.quantity, item.currency)}
                        </strong>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {!demoOrderPlaced && items.length > 0 && (
          <div className="cart-drawer-footer">
            {isCheckoutView ? (
              <>
                {promoResult.valid && (
                  <div className="cart-totals-row cart-discount-row">
                    <span>
                      Promo ({promoResult.code} • {promoResult.discountPercent}% OFF)
                    </span>
                    <strong>−{formatPrice(discountAmount)}</strong>
                  </div>
                )}
                <div className="cart-totals-row cart-totals-main">
                  <span>Order Total ({totalCount} item{totalCount > 1 ? 's' : ''})</span>
                  <strong>{formatPrice(finalTotal)}</strong>
                </div>
                <button
                  type="submit"
                  form="demo-checkout-form"
                  className="btn btn-primary btn-full"
                >
                  {paymentMethod === 'cod'
                    ? `Confirm COD Order — ${formatPrice(finalTotal)}`
                    : `Pay ${formatPrice(finalTotal)} (Demo)`}
                </button>
              </>
            ) : (
              <>
                <div className="cart-promo-bar">
                  {promoResult.valid ? (
                    <div className="promo-applied-box">
                      <div className="promo-applied-info">
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>
                          <strong>{promoResult.code}</strong> ({promoResult.discountPercent}% OFF • −{formatPrice(discountAmount)})
                        </span>
                      </div>
                      <button
                        type="button"
                        className="promo-remove-btn"
                        onClick={handleRemovePromo}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="promo-input-row">
                        <input
                          type="text"
                          className="promo-code-input"
                          placeholder={
                            activeOffer?.code
                              ? `Promo code (try ${activeOffer.code})`
                              : 'Enter promo code'
                          }
                          value={promoInput}
                          onChange={(e) => {
                            setPromoInput(e.target.value.toUpperCase());
                            if (promoFeedback) setPromoFeedback('');
                          }}
                          aria-label="Promo code"
                        />
                        <button
                          type="button"
                          className="btn btn-accent promo-apply-btn"
                          onClick={() => handleApplyPromo()}
                        >
                          Apply
                        </button>
                      </div>
                      {promoFeedback && (
                        <span className="field-error" role="alert">
                          {promoFeedback}
                        </span>
                      )}
                      {activeOffer?.code && (
                        <div className="promo-hint-row">
                          <span>
                            Offer: <strong>{activeOffer.code}</strong> ({activeOffer.description})
                          </span>
                          <button
                            type="button"
                            className="sample-fill-btn"
                            onClick={() => handleApplyPromo(activeOffer.code)}
                          >
                            Apply
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="cart-totals-row">
                  <span>MRP Total</span>
                  <span>{formatPrice(totalMrp)}</span>
                </div>
                <div className="cart-totals-row">
                  <span>Subtotal</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                {promoResult.valid && (
                  <div className="cart-totals-row cart-discount-row">
                    <span>Promo Discount ({promoResult.code})</span>
                    <strong>−{formatPrice(discountAmount)}</strong>
                  </div>
                )}
                <div className="cart-totals-row cart-totals-main">
                  <span>Payable Total</span>
                  <strong>{formatPrice(finalTotal)}</strong>
                </div>
                <p className="cart-demo-caption">
                  Demo checkout mode: enter delivery address &amp; choose payment method
                  without real payment processing.
                </p>
                <div className="cart-footer-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-full"
                    onClick={() => setStep('checkout')}
                  >
                    Place Order — {formatPrice(finalTotal)}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-full"
                    onClick={onClearCart}
                  >
                    Clear Cart
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
