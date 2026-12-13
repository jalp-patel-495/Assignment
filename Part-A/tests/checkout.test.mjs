import test from 'node:test';
import assert from 'node:assert/strict';

import {
  formatCardExpiry,
  formatCardNumber,
  isValidFutureExpiry,
  validateAddress,
  validateCheckoutForm,
  validatePayment,
} from '../src/utils/checkoutValidation.js';

const VALID_ADDRESS = {
  fullName: 'Aarav Mehta',
  phone: '9876543210',
  street: '402 Maple Residency, 12th Main Indiranagar',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560038',
};

const REF_DATE = new Date('2026-12-10T12:00:00+05:30');

test('validateAddress accepts valid Indian delivery address and rejects invalid fields', () => {
  const ok = validateAddress(VALID_ADDRESS);
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, {});

  const bad = validateAddress({
    fullName: 'A',
    phone: '12345',
    street: 'Short',
    city: '123',
    state: '',
    pincode: '012345',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.fullName);
  assert.ok(bad.errors.phone);
  assert.ok(bad.errors.street);
  assert.ok(bad.errors.city);
  assert.ok(bad.errors.state);
  assert.ok(bad.errors.pincode);
});

test('validatePayment handles Card, NetBanking, and Cash on Delivery rules', () => {
  // Valid Card
  const cardOk = validatePayment(
    'card',
    {
      cardHolder: 'Aarav Mehta',
      cardNumber: '4242 4242 4242 4242',
      cardExpiry: '12/29',
      cardCvv: '123',
    },
    REF_DATE
  );
  assert.equal(cardOk.valid, true);
  assert.equal(cardOk.summaryLabel, 'Card (Demo •••• 4242)');

  // Expired / invalid Card
  const cardBad = validatePayment(
    'card',
    {
      cardHolder: '',
      cardNumber: '4242',
      cardExpiry: '01/25',
      cardCvv: '1',
    },
    REF_DATE
  );
  assert.equal(cardBad.valid, false);
  assert.ok(cardBad.errors.cardHolder);
  assert.ok(cardBad.errors.cardNumber);
  assert.ok(cardBad.errors.cardExpiry);
  assert.ok(cardBad.errors.cardCvv);

  // NetBanking
  const nbMissing = validatePayment(
    'netbanking',
    { bankName: '', accountNumber: '' },
    REF_DATE
  );
  assert.equal(nbMissing.valid, false);
  assert.ok(nbMissing.errors.bankName);
  assert.ok(nbMissing.errors.accountNumber);

  const nbShortAccount = validatePayment(
    'netbanking',
    { bankName: 'HDFC Bank', accountNumber: '12345' },
    REF_DATE
  );
  assert.equal(nbShortAccount.valid, false);
  assert.ok(nbShortAccount.errors.accountNumber);

  const nbOk = validatePayment(
    'netbanking',
    { bankName: 'HDFC Bank', accountNumber: '123456789012' },
    REF_DATE
  );
  assert.equal(nbOk.valid, true);
  assert.equal(nbOk.summaryLabel, 'NetBanking (HDFC Bank •••• 9012 — Demo)');

  // Cash on Delivery
  const codOk = validatePayment('cod', {}, REF_DATE);
  assert.equal(codOk.valid, true);
  assert.equal(codOk.summaryLabel, 'Cash on Delivery (Pay at doorstep)');
});

test('validateCheckoutForm combines address and payment validation cleanly', () => {
  const result = validateCheckoutForm(
    {
      address: VALID_ADDRESS,
      paymentMethod: 'cod',
      paymentDetails: {},
    },
    REF_DATE
  );
  assert.equal(result.valid, true);
  assert.equal(result.cleanedAddress.pincode, '560038');

  assert.equal(formatCardNumber('4242424242424242'), '4242 4242 4242 4242');
  assert.equal(formatCardExpiry('1229'), '12/29');
  assert.equal(isValidFutureExpiry('12/26', REF_DATE), true);
  assert.equal(isValidFutureExpiry('13/28', REF_DATE), false);
});
