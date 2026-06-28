/* =========================================================
   GLINA — интерактив каталога
   Vanilla JS, без библиотек. Фильтр, «весь каталог»,
   корзина с подсчётом и сохранением в localStorage.
   ========================================================= */
(() => {
  'use strict';

  const KEY = 'glina-cart';

  /* Узкий неразрывный пробел между разрядами: 1 890 ₽ */
  const groupDigits = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F');
  const money = (n) => groupDigits(n) + '\u00A0\u20BD';

  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (m) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]
  ));

  /* =========================================================
     Каталог: фильтр по категориям + «Смотреть весь каталог»
     ========================================================= */
  const grid = document.getElementById('grid');
  const cards = Array.from(grid.querySelectorAll('.card'));
  const filters = document.getElementById('filters');
  const showAllBtn = document.getElementById('show-all');
  const emptyMsg = document.getElementById('catalog-empty');

  const state = { filter: 'all', expanded: false };

  function renderCatalog() {
    let visible = 0;

    cards.forEach((card) => {
      const isExtra = card.classList.contains('card--extra');
      let show;
      if (state.filter === 'all') {
        show = isExtra ? state.expanded : true;
      } else {
        show = card.dataset.cat === state.filter;
      }
      card.classList.toggle('is-hidden', !show);
      if (show) visible += 1;
    });

    const hasHiddenExtras = state.filter === 'all' && !state.expanded
      && cards.some((c) => c.classList.contains('card--extra'));
    showAllBtn.closest('.catalog__foot').style.display = hasHiddenExtras ? '' : 'none';

    emptyMsg.hidden = visible > 0;
  }

  filters.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    state.filter = chip.dataset.filter;
    filters.querySelectorAll('.chip').forEach((c) => {
      const active = c === chip;
      c.classList.toggle('chip--active', active);
      c.setAttribute('aria-pressed', String(active));
    });
    renderCatalog();
  });

  showAllBtn.addEventListener('click', () => {
    state.expanded = true;
    renderCatalog();
  });

  /* =========================================================
     Избранное (сердечко)
     ========================================================= */
  grid.addEventListener('click', (e) => {
    const wish = e.target.closest('.wish');
    if (!wish) return;
    const active = wish.classList.toggle('is-active');
    wish.setAttribute('aria-pressed', String(active));
  });

  /* =========================================================
     Корзина
     ========================================================= */
  const cartEl = document.getElementById('cart');
  const listEl = document.getElementById('cart-list');
  const countEl = document.getElementById('cart-count');
  const totalEl = document.getElementById('cart-total');
  const openBtn = document.getElementById('cart-open');
  const noteEl = document.getElementById('cart-note');

  let cart = loadCart();

  function loadCart() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }
  function saveCart() {
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* приватный режим */ }
  }

  function addToCart(card) {
    const btn = card.querySelector('.add');
    const id = btn.dataset.name;
    const existing = cart.find((i) => i.id === id);

    if (existing) {
      existing.qty += 1;
    } else {
      const media = card.querySelector('.card__media');
      const ware = card.querySelector('.ware');
      const tone = [...media.classList].find((c) => c.startsWith('tone-')) || 'tone-1';
      cart.push({
        id,
        name: btn.dataset.name,
        price: Number(btn.dataset.price),
        qty: 1,
        tone,
        svg: ware ? ware.outerHTML : ''
      });
    }
    saveCart();
    renderCart();
  }

  function changeQty(id, delta) {
    const item = cart.find((i) => i.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) cart = cart.filter((i) => i.id !== id);
    saveCart();
    renderCart();
  }

  function removeItem(id) {
    cart = cart.filter((i) => i.id !== id);
    saveCart();
    renderCart();
  }

  function renderCart() {
    const count = cart.reduce((s, i) => s + i.qty, 0);
    const total = cart.reduce((s, i) => s + i.qty * i.price, 0);

    countEl.textContent = String(count);
    countEl.hidden = count === 0;
    totalEl.textContent = money(total);
    cartEl.classList.toggle('has-items', cart.length > 0);
    if (cart.length) noteEl.hidden = true;

    listEl.innerHTML = cart.map((i) => `
      <li class="cart-item" data-id="${escapeHtml(i.id)}">
        <div class="cart-item__media ${i.tone}">${i.svg}</div>
        <div class="cart-item__info">
          <p class="cart-item__name">${escapeHtml(i.name)}</p>
          <p class="cart-item__price">${money(i.price)}</p>
          <div class="qty">
            <button type="button" data-dec aria-label="Уменьшить количество">&minus;</button>
            <span class="qty__val">${i.qty}</span>
            <button type="button" data-inc aria-label="Увеличить количество">+</button>
          </div>
        </div>
        <button class="cart-item__remove" type="button" data-remove aria-label="Удалить «${escapeHtml(i.name)}»">
          <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>
        </button>
      </li>`).join('');
  }

  /* Добавление из карточки + лёгкий фидбек на кнопке */
  grid.addEventListener('click', (e) => {
    const addBtn = e.target.closest('.add');
    if (!addBtn) return;
    addToCart(addBtn.closest('.card'));

    const original = addBtn.dataset.label || (addBtn.dataset.label = addBtn.textContent);
    addBtn.textContent = 'Добавлено ✓';
    addBtn.classList.add('is-added');
    clearTimeout(addBtn._timer);
    addBtn._timer = setTimeout(() => {
      addBtn.textContent = original;
      addBtn.classList.remove('is-added');
    }, 1200);

    openCart();
  });

  /* Управление количеством / удаление внутри корзины */
  listEl.addEventListener('click', (e) => {
    const li = e.target.closest('.cart-item');
    if (!li) return;
    const id = li.dataset.id;
    if (e.target.closest('[data-inc]')) changeQty(id, 1);
    else if (e.target.closest('[data-dec]')) changeQty(id, -1);
    else if (e.target.closest('[data-remove]')) removeItem(id);
  });

  /* Открытие / закрытие панели */
  function openCart() {
    cartEl.classList.add('is-open');
    cartEl.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeCart() {
    cartEl.classList.remove('is-open');
    cartEl.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  openBtn.addEventListener('click', openCart);
  cartEl.querySelectorAll('[data-cart-close]').forEach((b) => b.addEventListener('click', closeCart));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && cartEl.classList.contains('is-open')) closeCart();
  });

  /* Оформление (демо) */
  document.getElementById('checkout').addEventListener('click', () => {
    if (!cart.length) return;
    noteEl.hidden = false;
  });

  /* Старт */
  renderCatalog();
  renderCart();
})();
