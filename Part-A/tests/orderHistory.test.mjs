import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DELIVERY_STAGES,
  advanceDeliveryStage,
  createOrderRecord,
  filterOrdersByQuery,
} from '../src/utils/orderHistory.js';

test('createOrderRecord builds booking record with initial delivery stage', () => {
  const order = createOrderRecord({
    reference: 'DB-445566',
    items: [
      {
        id: 'classic-cold-brew',
        name: 'Daily Brew Classic Cold Brew',
        pack: '200 ml × 6 pack',
        price: 540,
        currency: '₹',
        quantity: 2,
      },
    ],
    total: 1080,
    paymentMethod: 'netbanking',
    paymentSummary: 'NetBanking (HDFC Bank •••• 9012 — Demo)',
    address: {
      fullName: 'Aarav Mehta',
      phone: '9876543210',
      street: '402 Maple Residency',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
    },
    now: new Date('2026-12-13T10:00:00+05:30'),
  });

  assert.equal(order.reference, 'DB-445566');
  assert.equal(order.itemCount, 2);
  assert.equal(order.total, 1080);
  assert.equal(order.deliveryStageIndex, 0);
  assert.equal(DELIVERY_STAGES[order.deliveryStageIndex].label, 'Order Booked');
});

test('advanceDeliveryStage increments up to Delivered and stops cleanly', () => {
  let order = createOrderRecord({
    reference: 'DB-112233',
    items: [],
    total: 540,
  });

  order = advanceDeliveryStage(order);
  assert.equal(order.deliveryStageIndex, 1);
  order = advanceDeliveryStage(order);
  assert.equal(order.deliveryStageIndex, 2);
  order = advanceDeliveryStage(order);
  assert.equal(order.deliveryStageIndex, 3);
  order = advanceDeliveryStage(order);
  assert.equal(order.deliveryStageIndex, 3);
  assert.equal(DELIVERY_STAGES[order.deliveryStageIndex].label, 'Delivered');
});

test('filterOrdersByQuery filters by booking ID, buyer name, and coffee name', () => {
  const orders = [
    createOrderRecord({
      reference: 'DB-100001',
      items: [{ id: 'classic-cold-brew', name: 'Daily Brew Classic Cold Brew', quantity: 1, price: 540 }],
      total: 540,
      address: { fullName: 'Aarav Mehta', phone: '9876543210' },
    }),
    createOrderRecord({
      reference: 'DB-200002',
      items: [{ id: 'hazelnut-cold-brew', name: 'Daily Brew Hazelnut Cold Brew', quantity: 1, price: 595 }],
      total: 595,
      address: { fullName: 'Priya Nair', phone: '9123456789' },
    }),
  ];

  assert.equal(filterOrdersByQuery(orders, '').length, 2);
  assert.equal(filterOrdersByQuery(orders, 'DB-200002')[0].address.fullName, 'Priya Nair');
  assert.equal(filterOrdersByQuery(orders, 'Aarav')[0].reference, 'DB-100001');
  assert.equal(filterOrdersByQuery(orders, 'Hazelnut')[0].reference, 'DB-200002');
  assert.equal(filterOrdersByQuery(orders, 'NonExistent').length, 0);
});
