const STORAGE_KEY = 'freshbasket_cart_v1';

const state = {
  fruits: [],
  categories: ['All'],
  activeCategory: 'All',
  search: '',
  cart: {}, // { [fruitId]: qtyInKg }
  promoCode: ''
};

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  })}`;
}

function loadSavedState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (saved.cart && typeof saved.cart === 'object') {
      state.cart = saved.cart;
    }
    if (typeof saved.promoCode === 'string') {
      state.promoCode = saved.promoCode;
      document.getElementById('promoInput').value = state.promoCode;
    }
  } catch {
    state.cart = {};
  }
}

function persistState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ cart: state.cart, promoCode: state.promoCode })
  );
}

async function fetchFruits() {
  const params = new URLSearchParams();
  if (state.search.trim()) params.set('search', state.search.trim());
  if (state.activeCategory && state.activeCategory !== 'All') {
    params.set('category', state.activeCategory);
  }

  const res = await fetch(`/api/fruits?${params.toString()}`);
  const data = await res.json();
  state.fruits = data.fruits || [];
  state.categories = data.categories || ['All'];
  if (data.version) {
    document.getElementById('versionPill').textContent = `v${data.version}`;
  }

  renderCategories();
  renderFruits();
}

function renderCategories() {
  const container = document.getElementById('categoryPills');
  container.innerHTML = '';

  for (const cat of state.categories) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pill ${state.activeCategory === cat ? 'active' : ''}`;
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      state.activeCategory = cat;
      fetchFruits();
    });
    container.appendChild(btn);
  }
}

function updateQty(fruitId, delta) {
  const current = Number(state.cart[fruitId] || 0);
  const next = Math.round((current + delta) * 10) / 10;
  if (next <= 0) {
    delete state.cart[fruitId];
  } else {
    state.cart[fruitId] = next;
  }
  persistState();
  renderFruits();
  refreshBill();
}

function renderFruits() {
  const grid = document.getElementById('fruitGrid');
  grid.innerHTML = '';

  if (state.fruits.length === 0) {
    grid.innerHTML =
      '<div class="panel empty-state" style="grid-column: 1 / -1;">No fruits match your search/filter. Try another keyword!</div>';
    return;
  }

  for (const fruit of state.fruits) {
    const qty = state.cart[fruit.id] || 0;
    const card = document.createElement('article');
    card.className = 'fruit-card';

    card.innerHTML = `
      <div class="card-top">
        <span class="fruit-emoji">${fruit.emoji}</span>
        <span class="fruit-tag">${fruit.tag}</span>
      </div>
      <div>
        <div class="fruit-name">${fruit.name}</div>
        <div class="fruit-cat">${fruit.category}</div>
      </div>
      <p class="fruit-desc">${fruit.description}</p>
      <div class="card-footer">
        <div class="price">${formatINR(fruit.pricePerKg)} <span>/${fruit.unit}</span></div>
        <div class="action-slot"></div>
      </div>
    `;

    const slot = card.querySelector('.action-slot');
    if (qty > 0) {
      slot.innerHTML = `
        <div class="qty-control">
          <button type="button" class="qty-btn minus">−</button>
          <span class="qty-value">${qty} kg</span>
          <button type="button" class="qty-btn plus">+</button>
        </div>
      `;
      slot.querySelector('.minus').addEventListener('click', () => updateQty(fruit.id, -0.5));
      slot.querySelector('.plus').addEventListener('click', () => updateQty(fruit.id, 0.5));
    } else {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'add-btn';
      btn.textContent = '+ Add 1 kg';
      btn.addEventListener('click', () => updateQty(fruit.id, 1));
      slot.appendChild(btn);
    }

    grid.appendChild(card);
  }
}

async function refreshBill() {
  const items = Object.entries(state.cart).map(([id, qty]) => ({ id, qty }));

  const res = await fetch('/api/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, promoCode: state.promoCode })
  });
  const bill = await res.json();

  const totalItemsCount = bill.items.length;
  document.getElementById('navCartCount').textContent = totalItemsCount;

  const clearBtn = document.getElementById('clearCartBtn');
  clearBtn.classList.toggle('hidden', totalItemsCount === 0);

  const cartItemsEl = document.getElementById('cartItems');
  if (bill.items.length === 0) {
    cartItemsEl.innerHTML =
      '<div class="empty-state">Your basket is empty. Add fresh fruits to calculate your bill!</div>';
  } else {
    cartItemsEl.innerHTML = bill.items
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
  }

  const pct = Math.min(100, (bill.subtotal / bill.freeDeliveryThreshold) * 100);
  document.getElementById('deliveryProgress').style.width = `${pct}%`;
  document.getElementById('deliveryText').textContent =
    bill.subtotal === 0
      ? `Add ${formatINR(bill.freeDeliveryThreshold)} for FREE delivery`
      : bill.freeDeliveryRemaining > 0
      ? `Add ${formatINR(bill.freeDeliveryRemaining)} more for FREE delivery!`
      : '🎉 Yay! You unlocked FREE delivery!';

  const promoMsgEl = document.getElementById('promoMsg');
  promoMsgEl.textContent = bill.promoMessage || '';
  promoMsgEl.className = `promo-msg ${bill.appliedPromo ? 'ok' : bill.promoMessage ? 'err' : ''}`;

  document.getElementById('subtotalVal').textContent = formatINR(bill.subtotal);
  document.getElementById('discountVal').textContent = `-${formatINR(bill.discount)}`;
  document.getElementById('deliveryVal').textContent =
    bill.deliveryFee === 0 && bill.subtotal > 0 ? 'FREE' : formatINR(bill.deliveryFee);
  document.getElementById('totalVal').textContent = formatINR(bill.total);

  document.getElementById('proceedCheckoutBtn').disabled = bill.items.length === 0;
}

function init() {
  loadSavedState();

  let searchTimer;
  document.getElementById('searchInput').addEventListener('input', (e) => {
    state.search = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(fetchFruits, 180);
  });

  document.getElementById('applyPromoBtn').addEventListener('click', () => {
    state.promoCode = document.getElementById('promoInput').value.trim().toUpperCase();
    persistState();
    refreshBill();
  });

  document.getElementById('clearCartBtn').addEventListener('click', () => {
    state.cart = {};
    state.promoCode = '';
    document.getElementById('promoInput').value = '';
    persistState();
    renderFruits();
    refreshBill();
  });

  document.getElementById('proceedCheckoutBtn').addEventListener('click', () => {
    window.location.href = '/checkout.html';
  });

  fetchFruits();
  refreshBill();
}

init();
