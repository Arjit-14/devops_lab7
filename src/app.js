const path = require('path');
const express = require('express');
const { FRUITS, CATEGORIES } = require('./data/fruits');
const { filterFruits, calculateBill } = require('./utils/calculator');
const pkg = require('../package.json');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    app: 'FreshBasket',
    version: pkg.version,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/fruits', (req, res) => {
  const { search = '', category = 'All' } = req.query;
  const fruits = filterFruits(FRUITS, { search, category });
  res.json({
    version: pkg.version,
    categories: CATEGORIES,
    count: fruits.length,
    fruits
  });
});

app.post('/api/calculate', (req, res) => {
  const { items = [], promoCode = '' } = req.body || {};
  if (!Array.isArray(items)) {
    return res.status(400).json({ error: 'Items must be an array.' });
  }
  const bill = calculateBill(items, promoCode);
  return res.json(bill);
});

app.post('/api/checkout', (req, res) => {
  const { customer = {}, items = [], promoCode = '' } = req.body || {};
  const name = String(customer.name || '').trim();
  const phone = String(customer.phone || '').trim();
  const address = String(customer.address || '').trim();
  const paymentMethod = String(customer.paymentMethod || 'UPI').trim();

  if (!name || !address) {
    return res.status(400).json({ error: 'Customer name and delivery address are required.' });
  }

  const bill = calculateBill(items, promoCode);
  if (bill.items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty. Add at least one fruit before checkout.' });
  }

  const orderId = `FB-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

  return res.status(201).json({
    orderId,
    status: 'Confirmed',
    estimatedDelivery: '45 - 60 mins',
    customer: { name, phone, address, paymentMethod },
    bill,
    createdAt: new Date().toISOString()
  });
});

module.exports = app;
