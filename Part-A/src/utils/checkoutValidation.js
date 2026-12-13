/**
 * Validation utilities for Daily Brew Demo Checkout
 * (Delivery Address + 3 Payment Methods: Card, NetBanking, Cash on Delivery).
 * Demo-only validation: never processes real payments.
 */

export const SUPPORTED_BANKS = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India',
  'Axis Bank',
  'Kotak Mahindra Bank',
];

export const PAYMENT_METHODS = [
  {
    id: 'card',
    label: 'Credit / Debit Card',
    subtitle: 'Visa, Mastercard, RuPay (Demo)',
  },
  {
    id: 'netbanking',
    label: 'NetBanking',
    subtitle: 'Major Indian Banks (Demo)',
  },
  {
    id: 'cod',
    label: 'Cash on Delivery',
    subtitle: 'Pay on doorstep delivery',
  },
];

/**
 * Formats a 16-digit card number into groups of 4 for readable input.
 */
export function formatCardNumber(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

/**
 * Formats expiry date input as MM/YY.
 */
export function formatCardExpiry(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

/**
 * Checks card expiry MM/YY against referenceDate (month/year inclusive).
 */
export function isValidFutureExpiry(expiry, referenceDate = new Date()) {
  const match = /^(\d{2})\/(\d{2})$/.exec(String(expiry || '').trim());
  if (!match) return false;

  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;

  const currentYear = referenceDate.getFullYear();
  const currentMonth = referenceDate.getMonth() + 1;

  if (year < currentYear) return false;
  if (year === currentYear && month < currentMonth) return false;
  return true;
}

/**
 * Validates delivery address fields.
 */
export function validateAddress(address) {
  const errors = {};
  const data = address && typeof address === 'object' ? address : {};

  const fullName = String(data.fullName || '').trim();
  const phone = String(data.phone || '').replace(/\s+/g, '');
  const street = String(data.street || '').trim();
  const city = String(data.city || '').trim();
  const state = String(data.state || '').trim();
  const pincode = String(data.pincode || '').trim();

  if (fullName.length < 2 || !/^[a-zA-Z\s.'-]+$/.test(fullName)) {
    errors.fullName = 'Please enter a valid recipient name (at least 2 letters).';
  }

  if (!/^[6-9]\d{9}$/.test(phone)) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number (starts with 6–9).';
  }

  if (street.length < 8) {
    errors.street = 'Please enter complete house/flat no. and street address (min 8 characters).';
  }

  if (city.length < 2 || !/^[a-zA-Z\s.'-]+$/.test(city)) {
    errors.city = 'Please enter a valid city name.';
  }

  if (state.length < 2 || !/^[a-zA-Z\s.'-]+$/.test(state)) {
    errors.state = 'Please enter a valid state name.';
  }

  if (!/^[1-9]\d{5}$/.test(pincode)) {
    errors.pincode = 'Enter a valid 6-digit PIN code (cannot start with 0).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: { fullName, phone, street, city, state, pincode },
  };
}

/**
 * Validates selected payment method ('card' | 'netbanking' | 'cod') and its details.
 */
export function validatePayment(paymentMethod, details, referenceDate = new Date()) {
  const errors = {};
  const data = details && typeof details === 'object' ? details : {};

  if (!['card', 'netbanking', 'cod'].includes(paymentMethod)) {
    errors.paymentMethod = 'Please choose a payment method.';
    return { valid: false, errors, summaryLabel: '' };
  }

  if (paymentMethod === 'card') {
    const cardHolder = String(data.cardHolder || '').trim();
    const cardDigits = String(data.cardNumber || '').replace(/\D/g, '');
    const cardExpiry = String(data.cardExpiry || '').trim();
    const cardCvv = String(data.cardCvv || '').trim();

    if (cardHolder.length < 2 || !/^[a-zA-Z\s.'-]+$/.test(cardHolder)) {
      errors.cardHolder = 'Enter the cardholder name as shown on the demo card.';
    }
    if (!/^\d{16}$/.test(cardDigits)) {
      errors.cardNumber = 'Enter a valid 16-digit demo card number.';
    }
    if (!isValidFutureExpiry(cardExpiry, referenceDate)) {
      errors.cardExpiry = 'Enter a valid future expiry date (MM/YY).';
    }
    if (!/^\d{3,4}$/.test(cardCvv)) {
      errors.cardCvv = 'Enter a valid 3 or 4 digit CVV.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
      summaryLabel:
        cardDigits.length === 16
          ? `Card (Demo •••• ${cardDigits.slice(-4)})`
          : 'Card (Demo)',
    };
  }

  if (paymentMethod === 'netbanking') {
    const bankName = String(data.bankName || '').trim();
    const accountDigits = String(data.accountNumber || '').replace(/\D/g, '');

    if (!SUPPORTED_BANKS.includes(bankName)) {
      errors.bankName = 'Please select your bank for NetBanking.';
    }
    if (!/^\d{9,18}$/.test(accountDigits)) {
      errors.accountNumber = 'Enter a valid 9 to 18 digit demo account number.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
      summaryLabel:
        bankName && accountDigits.length >= 4
          ? `NetBanking (${bankName} •••• ${accountDigits.slice(-4)} — Demo)`
          : bankName
            ? `NetBanking (${bankName} — Demo)`
            : 'NetBanking (Demo)',
    };
  }

  return {
    valid: true,
    errors: {},
    summaryLabel: 'Cash on Delivery (Pay at doorstep)',
  };
}

/**
 * Combined checkout validator for address + payment.
 */
export function validateCheckoutForm(formState, referenceDate = new Date()) {
  const addr = validateAddress(formState?.address);
  const pay = validatePayment(
    formState?.paymentMethod,
    formState?.paymentDetails,
    referenceDate
  );

  return {
    valid: addr.valid && pay.valid,
    errors: {
      ...addr.errors,
      ...pay.errors,
    },
    cleanedAddress: addr.cleaned,
    paymentSummary: pay.summaryLabel,
  };
}
