const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { FRUITS } = require('../src/data/fruits');
const { calculateBill, filterFruits } = require('../src/utils/calculator');

test('calculateBill computes subtotal and delivery fee under ₹500', () => {
  const bill = calculateBill([{ id: 'kashmir-apple', qty: 2 }]); // 2 * 180 = 360
  assert.equal(bill.subtotal, 360);
  assert.equal(bill.discount, 0);
  assert.equal(bill.deliveryFee, 40);
  assert.equal(bill.total, 400);
});

test('calculateBill unlocks free delivery at ₹500 or above', () => {
  const bill = calculateBill([{ id: 'alphonso-mango', qty: 2 }]); // 2 * 320 = 640
  assert.equal(bill.subtotal, 640);
  assert.equal(bill.deliveryFee, 0);
  assert.equal(bill.total, 640);
});

test('calculateBill applies FRESH10 promo code (10% off)', () => {
  const bill = calculateBill([{ id: 'alphonso-mango', qty: 2 }], 'FRESH10'); // 640 - 64 = 576
  assert.equal(bill.appliedPromo, 'FRESH10');
  assert.equal(bill.discount, 64);
  assert.equal(bill.total, 576);
});

test('filterFruits supports search and category filters', () => {
  const citrus = filterFruits(FRUITS, { category: 'Citrus' });
  assert.ok(citrus.length >= 2);
  assert.ok(citrus.every((f) => f.category === 'Citrus'));

  const mangoSearch = filterFruits(FRUITS, { search: 'mango' });
  assert.equal(mangoSearch.length, 1);
  assert.equal(mangoSearch[0].id, 'alphonso-mango');
});

test('API endpoints (/health, /api/fruits, /api/checkout) work end-to-end', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');

    const fruitsRes = await fetch(`${baseUrl}/api/fruits?category=Tropical`);
    assert.equal(fruitsRes.status, 200);
    const fruitsData = await fruitsRes.json();
    assert.ok(fruitsData.count >= 2);

    const checkoutRes = await fetch(`${baseUrl}/api/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: { name: 'Test User', address: '123 MG Road, Pune', paymentMethod: 'UPI' },
        items: [{ id: 'robusta-banana', qty: 2 }],
        promoCode: 'FRESH10'
      })
    });
    assert.equal(checkoutRes.status, 201);
    const order = await checkoutRes.json();
    assert.match(order.orderId, /^FB-/);
    assert.equal(order.bill.subtotal, 120);
    assert.equal(order.bill.discount, 12);
    assert.equal(order.bill.deliveryFee, 40);
    assert.equal(order.bill.total, 148);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
