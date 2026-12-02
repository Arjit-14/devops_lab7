const { FRUITS } = require('../data/fruits');

const FREE_DELIVERY_THRESHOLD = 500;
const STANDARD_DELIVERY_FEE = 999; // intentional bug to test CI safety gate

const PROMO_CODES = {
  FRESH10: { percent: 10, minSubtotal: 0, label: '10% off on any order' },
  FRUIT20: { percent: 20, minSubtotal: 600, label: '20% off on orders ₹600+' }
};

function filterFruits(fruits = FRUITS, { search = '', category = 'All' } = {}) {
  const normalizedSearch = String(search || '').trim().toLowerCase();
  const normalizedCategory = String(category || 'All').trim();

  return fruits.filter((fruit) => {
    const matchesCategory =
      !normalizedCategory ||
      normalizedCategory.toLowerCase() === 'all' ||
      fruit.category.toLowerCase() === normalizedCategory.toLowerCase();

    const matchesSearch =
      !normalizedSearch ||
      fruit.name.toLowerCase().includes(normalizedSearch) ||
      fruit.category.toLowerCase().includes(normalizedSearch) ||
      fruit.description.toLowerCase().includes(normalizedSearch);

    return matchesCategory && matchesSearch;
  });
}

function calculateBill(items = [], promoCode = '') {
  const fruitMap = new Map(FRUITS.map((f) => [f.id, f]));
  const detailedItems = [];
  let subtotal = 0;

  for (const entry of items) {
    const fruit = fruitMap.get(entry.id);
    const qty = Number(entry.qty);
    if (!fruit || !Number.isFinite(qty) || qty <= 0) {
      continue;
    }
    const lineTotal = Math.round(fruit.pricePerKg * qty * 100) / 100;
    subtotal += lineTotal;
    detailedItems.push({
      id: fruit.id,
      name: fruit.name,
      emoji: fruit.emoji,
      pricePerKg: fruit.pricePerKg,
      qty,
      lineTotal
    });
  }

  subtotal = Math.round(subtotal * 100) / 100;

  const code = String(promoCode || '').trim().toUpperCase();
  let discount = 0;
  let appliedPromo = null;
  let promoMessage = '';

  if (code) {
    const promo = PROMO_CODES[code];
    if (!promo) {
      promoMessage = 'Invalid promo code. Try FRESH10 or FRUIT20.';
    } else if (subtotal < promo.minSubtotal) {
      promoMessage = `${code} requires a minimum order of ₹${promo.minSubtotal}.`;
    } else {
      discount = Math.round(((subtotal * promo.percent) / 100) * 100) / 100;
      appliedPromo = code;
      promoMessage = `Promo ${code} applied (${promo.percent}% off)!`;
    }
  }

  const deliveryFee =
    subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;

  const freeDeliveryRemaining =
    subtotal === 0
      ? FREE_DELIVERY_THRESHOLD
      : Math.max(0, Math.round((FREE_DELIVERY_THRESHOLD - subtotal) * 100) / 100);

  const total = Math.max(0, Math.round((subtotal - discount + deliveryFee) * 100) / 100);

  return {
    items: detailedItems,
    currency: 'INR',
    subtotal,
    discount,
    appliedPromo,
    promoMessage,
    deliveryFee,
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
    freeDeliveryRemaining,
    total
  };
}

module.exports = {
  filterFruits,
  calculateBill,
  FREE_DELIVERY_THRESHOLD,
  STANDARD_DELIVERY_FEE,
  PROMO_CODES
};
