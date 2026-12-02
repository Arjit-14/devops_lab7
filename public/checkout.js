const STORAGE_KEY = 'freshbasket_cart_v1';

let savedCart = {};
let savedPromo = '';

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  })}`;
}

function getCartItemsArray() {
  return Object.entries(savedCart).map(([id, qty]) => ({ id, qty }));
}

async function loadSummary() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    savedCart = parsed.cart || {};
    savedPromo = parsed.promoCode || '';
  } catch {
    savedCart = {};
    savedPromo = '';
  }

  const items = getCartItemsArray();
  const res = await fetch('/api/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, promoCode: savedPromo })
  });
  const bill = await res.json();

  const list = document.getElementById('summaryItems');
  if (bill.items.length === 0) {
    list.innerHTML =
      '<div class="empty-state">Your cart is empty. <a href="/">Go back to add fruits</a>.</div>';
    document.getElementById('placeOrderBtn').disabled = true;
  } else {
    list.innerHTML = bill.items
      .map(
        (item) => `
          <div class="cart-row">
            <div>
              <div class="cart-row-name">${item.emoji} ${item.name}</div>
              <div class="cart-row-sub">${item.qty} kg × ${formatINR(item.pricePerKg)}</div>
            </div>
            <strong>${formatINR(item.lineTotal)}</strong>
          </div>
        `
      )
      .join('');
    document.getElementById('placeOrderBtn').disabled = false;
  }

  document.getElementById('sumSubtotal').textContent = formatINR(bill.subtotal);
  document.getElementById('sumDiscount').textContent = `-${formatINR(bill.discount)}`;
  document.getElementById('sumDelivery').textContent =
    bill.deliveryFee === 0 && bill.subtotal > 0 ? 'FREE' : formatINR(bill.deliveryFee);
  document.getElementById('sumTotal').textContent = formatINR(bill.total);
}

document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('checkoutError');
  errEl.textContent = '';

  const paymentRadio = document.querySelector('input[name="paymentMethod"]:checked');
  const payload = {
    customer: {
      name: document.getElementById('customerName').value.trim(),
      phone: document.getElementById('customerPhone').value.trim(),
      address: document.getElementById('customerAddress').value.trim(),
      paymentMethod: paymentRadio ? paymentRadio.value : 'UPI'
    },
    items: getCartItemsArray(),
    promoCode: savedPromo
  };

  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();

  if (!res.ok) {
    errEl.textContent = data.error || 'Unable to place order.';
    return;
  }

  localStorage.removeItem(STORAGE_KEY);
  document.getElementById('checkoutView').classList.add('hidden');
  document.getElementById('confirmationView').classList.remove('hidden');
  document.getElementById('confOrderId').textContent = `Order ID: ${data.orderId}`;
  document.getElementById('confDetails').innerHTML = `
    <p><strong>Delivering to:</strong> ${data.customer.name} (${data.customer.address})</p>
    <p><strong>Payment:</strong> ${data.customer.paymentMethod} • <strong>Total Paid:</strong> ${formatINR(data.bill.total)}</p>
    <p><strong>Estimated Delivery:</strong> ${data.estimatedDelivery}</p>
  `;
});

loadSummary();
