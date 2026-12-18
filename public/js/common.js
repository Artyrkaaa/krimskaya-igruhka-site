// Общий код для всех страниц: шапка, подвал, запросы к API, форматирование, корзина и избранное
const SITE = {
  name: 'Крымская игрушка',
  phone: '+7 (978) 718-45-95',
  phoneHref: '+79787184595',
  email: 'ippolitovaim@mail.ru',
  schedule: 'пн–пт 08:00–17:00',
  address: 'Республика Крым, г. Евпатория, пр-т Красноярский, 8а',
};

const ICONS = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  heart: '<path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2 0 3.3 1.1 5 3 1.7-1.9 3-3 5-3 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/>',
  cart: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  hand: '<path d="M7 11V6a1.5 1.5 0 0 1 3 0v5m0-1V4.5a1.5 1.5 0 0 1 3 0V10m0 0V5.5a1.5 1.5 0 0 1 3 0V12m0-3a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L3.5 14a1.6 1.6 0 0 1 2.7-1.7L7 13.5"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15zM5 19l7-7"/>',
  truck: '<path d="M2 6h11v10H2zM13 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
  chevronLeft: '<path d="M15 5l-7 7 7 7"/>',
  chevronRight: '<path d="M9 5l7 7-7 7"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 1v-7z"/>',
  gift: '<path d="M3 9h18v4H3zM5 13h14v8H5zM12 9v12M12 9C9 9 7 4 10 4c1.5 0 2 2 2 5zm0 0c3 0 5-5 2-5-1.5 0-2 2-2 5z"/>',
};
const icon = (name, attrs = '') => {
  const style = /fill=/.test(attrs) ? '' : 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  return `<svg viewBox="0 0 24 24" ${style} aria-hidden="true" ${attrs}>${ICONS[name] || ''}</svg>`;
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const formatPrice = n => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(Math.round(n)) + '\u00a0₽';
const formatDate = s => new Date(String(s).replace(' ', 'T') + (String(s).includes('Z') ? '' : 'Z')).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const qs = () => new URLSearchParams(location.search);

// ---------- Запросы к серверу ----------
const API = {
  async request(method, url, body) {
    const opts = { method, headers: {}, credentials: 'same-origin' };
    if (body instanceof FormData) opts.body = body;
    else if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'Ошибка запроса'), { status: res.status, data });
    return data;
  },
  get(url) { return this.request('GET', url); },
  post(url, body) { return this.request('POST', url, body ?? {}); },
  put(url, body) { return this.request('PUT', url, body ?? {}); },
  patch(url, body) { return this.request('PATCH', url, body ?? {}); },
  del(url, body) { return this.request('DELETE', url, body); },
};

// ---------- Корзина и избранное (хранятся в localStorage браузера) ----------
function createStore(key) {
  return {
    read() { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } },
    write(v) { localStorage.setItem(key, JSON.stringify(v)); document.dispatchEvent(new CustomEvent('store:change', { detail: key })); },
  };
}
const cartStore = createStore('krym_cart');
const Cart = {
  items() { return cartStore.read(); },                 // [{ id, qty }]
  count() { return this.items().reduce((s, i) => s + i.qty, 0); },
  qty(id) { return this.items().find(i => i.id === id)?.qty || 0; },
  add(id, qty = 1, max = 999) {
    const items = this.items();
    const it = items.find(i => i.id === id);
    if (it) it.qty = Math.min(it.qty + qty, max); else items.push({ id, qty: Math.min(qty, max) });
    cartStore.write(items);
  },
  setQty(id, qty) {
    const items = this.items().map(i => (i.id === id ? { ...i, qty: Math.max(1, Math.min(999, qty)) } : i));
    cartStore.write(items);
  },
  remove(id) { cartStore.write(this.items().filter(i => i.id !== id)); },
  clear() { cartStore.write([]); },
};
const favStore = createStore('krym_favorites');
const Fav = {
  ids() { return favStore.read(); },
  has(id) { return this.ids().includes(id); },
  toggle(id) {
    const ids = this.ids();
    const on = !ids.includes(id);
    favStore.write(on ? [...ids, id] : ids.filter(x => x !== id));
    return on;
  },
};

function toast(html, type = '') {
  let wrap = $('.toast-wrap');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; wrap.setAttribute('role', 'status'); document.body.append(wrap); }
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' toast--' + type : '');
  el.innerHTML = html;
  wrap.append(el);
  setTimeout(() => el.remove(), 3500);
}

function updateCounters() {
  $$('[data-cart-count]').forEach(el => { const c = Cart.count(); if (c > +(el.dataset.count || 0) && el.dataset.count !== undefined) animateOnce(el, 'is-bump'); el.textContent = c || ''; el.dataset.count = c; });
  $$('[data-fav-count]').forEach(el => { const c = Fav.ids().length; if (c > +(el.dataset.count || 0) && el.dataset.count !== undefined) animateOnce(el, 'is-bump'); el.textContent = c || ''; el.dataset.count = c; });
  $$('[data-fav-id]').forEach(btn => {
    const on = Fav.has(+btn.dataset.favId);
    btn.classList.toggle('fav-active', on);
    btn.setAttribute('aria-pressed', on);
    btn.setAttribute('aria-label', on ? 'Убрать из избранного' : 'Добавить в избранное');
  });
  $$('[data-cart-id]').forEach(btn => btn.classList.toggle('in-cart', Cart.qty(+btn.dataset.cartId) > 0));
}
document.addEventListener('store:change', updateCounters);
window.addEventListener('storage', updateCounters); // синхронизация между вкладками

// Делегирование кликов: «в корзину» и «в избранное» в любых карточках
document.addEventListener('click', e => {
  const fav = e.target.closest('[data-fav-id]');
  if (fav) {
    e.preventDefault();
    const on = Fav.toggle(+fav.dataset.favId);
    if (on) animateOnce(fav, 'is-pop');
    toast(on ? 'Добавлено в <a href="/favorites">избранное</a>' : 'Удалено из избранного');
  }
  const cart = e.target.closest('[data-cart-id]');
  if (cart) {
    e.preventDefault();
    Cart.add(+cart.dataset.cartId, 1, +cart.dataset.stock || 999);
    animateOnce(cart, 'is-bump');
    toast('Товар в <a href="/cart">корзине</a>');
  }
});

// ---------- Текущий пользователь ----------
let currentUser = null;
const userReady = API.get('/api/auth/me').then(r => { currentUser = r.user; renderUserLink(); return currentUser; }).catch(() => null);
function renderUserLink() {
  const a = $('#user-link');
  if (!a) return;
  a.href = currentUser ? '/account' : '/login';
  a.setAttribute('aria-label', currentUser ? 'Личный кабинет' : 'Войти');
  a.title = currentUser ? currentUser.name : 'Войти';
}

// ---------- Шапка и подвал ----------
const NAV = [
  ['/catalog', 'Каталог'],
  ['/catalog?sort=new', 'Новинки'],
  ['/delivery', 'Доставка и оплата'],
  ['/about', 'О компании'],
  ['/contacts', 'Контакты'],
];

function renderHeader() {
  const el = $('#site-header');
  if (!el) return;
  const path = location.pathname + location.search;
  el.innerHTML = `
    <div class="topbar"><div class="container topbar__in">
      <span><span class="topbar__info">Мягкие игрушки ручной работы из Евпатории · </span>${SITE.schedule}</span>
      <a href="tel:${SITE.phoneHref}">${SITE.phone}</a>
    </div></div>
    <div class="header"><div class="container">
      <div class="header__in">
        <button class="icon-btn burger" id="burger" aria-label="Открыть меню" aria-expanded="false" aria-controls="nav">${icon('menu')}</button>
        <a class="logo" href="/"><img src="/img/logo.svg" alt="" width="44" height="44"><span><b>${SITE.name}</b><small>мягкие игрушки с 1991 года</small></span></a>
        <nav class="nav" id="nav" aria-label="Основное меню">
          ${NAV.map(([href, t]) => `<a href="${href}" class="${path === href ? 'is-active' : ''}">${t}</a>`).join('')}
        </nav>
        <div class="search"><form action="/catalog" role="search"><input name="q" type="search" placeholder="Найти игрушку…" aria-label="Поиск" value="${esc(qs().get('q') || '')}"><button class="icon-btn" aria-label="Искать">${icon('search')}</button></form></div>
        <div class="header__actions">
          <a class="icon-btn" href="/favorites" aria-label="Избранное">${icon('heart')}<span class="badge-count" data-fav-count></span></a>
          <a class="icon-btn" id="user-link" href="/login" aria-label="Войти">${icon('user')}</a>
          <a class="icon-btn" href="/cart" aria-label="Корзина">${icon('cart')}<span class="badge-count" data-cart-count></span></a>
        </div>
      </div>
      <div class="search-mobile"><form action="/catalog" role="search"><input name="q" type="search" placeholder="Найти игрушку…" aria-label="Поиск" value="${esc(qs().get('q') || '')}"><button class="icon-btn" aria-label="Искать">${icon('search')}</button></form></div>
    </div></div>`;
  const burger = $('#burger'), nav = $('#nav');
  burger.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', open);
    burger.innerHTML = icon(open ? 'close' : 'menu');
  });
  nav.addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('is-open'); burger.innerHTML = icon('menu'); } });
}

function renderFooter() {
  const el = $('#site-footer');
  if (!el) return;
  const year = new Date().getFullYear();
  el.innerHTML = `<footer class="footer"><div class="container">
    <div class="footer__grid">
      <div>
        <div class="footer__logo"><img src="/img/logo.svg" alt="">${SITE.name}</div>
        <p>С 1991 года шьём мягкие игрушки из отечественного сертифицированного сырья. Розница, опт и игрушки с вашим логотипом.</p>
      </div>
      <div><h3>Каталог</h3><ul>
        <li><a href="/catalog?category=zhivotnye">Животные</a></li>
        <li><a href="/catalog?category=kukly">Куклы</a></li>
        <li><a href="/catalog?category=suveniry">Мягкие сувениры</a></li>
        <li><a href="/catalog?sort=new">Новинки</a></li>
      </ul></div>
      <div><h3>Покупателям</h3><ul>
        <li><a href="/about">О компании</a></li>
        <li><a href="/delivery">Доставка и оплата</a></li>
        <li><a href="/warranty">Гарантия и возврат</a></li>
        <li><a href="/contacts">Контакты</a></li>
        <li><a href="/offer">Публичная оферта</a></li>
        <li><a href="/privacy">Политика конфиденциальности</a></li>
      </ul></div>
      <div><h3>Контакты</h3><ul>
        <li><a href="tel:${SITE.phoneHref}">${SITE.phone}</a></li>
        <li><a href="mailto:${SITE.email}">${SITE.email}</a></li>
        <li>${SITE.address}</li>
        <li>${SITE.schedule}</li>
      </ul></div>
    </div>
    <div class="footer__bottom">
      <span>© 1991–${year} ИП Ипполитов С. М. · ИНН 911000069118 · ОГРНИП 314910233801736</span>
      <span>Учебный проект</span>
    </div>
  </div></footer>`;
}

// ---------- Карточка товара для сеток (каталог, главная, избранное) ----------
const ageText = a => `${a}+`;
function productCard(p) {
  const href = `/product?id=${p.id}`;
  const img = p.image || '/img/no-photo.svg';
  return `<article class="card">
    <a class="card__img" href="${href}" tabindex="-1" aria-hidden="true"><img src="${esc(img)}" alt="" loading="lazy" width="400" height="400"></a>
    <div class="card__labels">
      ${p.is_new ? '<span class="label label--new">Новинка</span>' : ''}
      ${p.stock === 0 ? '<span class="label label--out">Нет в наличии</span>' : ''}
      <span class="label label--age" title="Возрастное ограничение">${ageText(p.age_min)}</span>
    </div>
    <button class="icon-btn card__fav" data-fav-id="${p.id}" aria-label="Добавить в избранное">${icon('heart')}</button>
    <div class="card__body">
      <span class="card__cat">${esc(p.category_name || '')}</span>
      <a class="card__title" href="${href}">${esc(p.name)}</a>
      ${p.rating ? `<span class="rating-line">${stars(p.rating)} ${p.rating} · ${p.reviews_count}</span>` : ''}
      <span class="card__meta">${p.size_cm ? p.size_cm + ' см' : ''}${p.material ? ' · ' + esc(p.material) : ''}</span>
      <div class="card__bottom">
        <span class="price">${formatPrice(p.price)}${p.old_price ? `<s>${formatPrice(p.old_price)}</s>` : ''}</span>
        ${p.stock > 0 ? `<button class="btn card__cart" data-cart-id="${p.id}" data-stock="${p.stock}" aria-label="В корзину">${icon('cart')}</button>` : ''}
      </div>
    </div>
  </article>`;
}
// Обновляет счётчики и состояния кнопок после отрисовки карточек
function refreshUI() {
  updateCounters();
}
const skeletons = n => Array.from({ length: n }, () => '<div class="skeleton"></div>').join('');

function stars(value, cls = '') {
  const star = on => `<svg viewBox="0 0 24 24" class="${on ? '' : 'off'}" fill="currentColor" aria-hidden="true">${ICONS.star}</svg>`;
  return `<span class="stars ${cls}" role="img" aria-label="Оценка ${value} из 5">${[1, 2, 3, 4, 5].map(i => star(i <= Math.round(value))).join('')}</span>`;
}

// ---------- Уведомление о cookie (152-ФЗ) ----------
function cookieBanner() {
  if (localStorage.getItem('krym_cookie_ok')) return;
  const el = document.createElement('div');
  el.className = 'cookie';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Использование cookie');
  el.innerHTML = `<p>Мы используем только технические cookie и localStorage — для входа в аккаунт, корзины и избранного. Подробнее — в <a href="/privacy">политике конфиденциальности</a>.</p>
    <button class="btn btn--sm">Понятно</button>`;
  el.querySelector('button').onclick = () => { localStorage.setItem('krym_cookie_ok', '1'); el.remove(); };
  document.body.append(el);
}

// ---------- Микроанимации ----------
// Перезапускает CSS-анимацию на элементе (класс снимается по окончании)
function animateOnce(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
}
// Плавное появление блоков при прокрутке (один раз). Без поддержки IntersectionObserver — просто показываем.
function initReveal(root = document) {
  const els = $$('[data-reveal]', root).filter(el => !el.classList.contains('js-reveal'));
  if (!els.length || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
  }), { rootMargin: '0px 0px -40px 0px' });
  els.forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight) return; // первый экран не прячем
    el.classList.add('js-reveal');
    [...el.children].forEach((ch, i) => ch.style.setProperty('--d', `${Math.min(i, 6) * 60}ms`));
    io.observe(el);
  });
}

// Показ ошибок у полей формы: errors = { field: 'текст' }
function showFieldErrors(form, errors = {}) {
  $$('.field__error', form).forEach(e => e.remove());
  $$('.is-invalid', form).forEach(e => e.classList.remove('is-invalid'));
  for (const [name, msg] of Object.entries(errors)) {
    const input = form.elements[name];
    if (!input) continue;
    const el = input.length && !input.tagName ? input[0] : input;
    el.classList.add('is-invalid');
    const err = document.createElement('div');
    err.className = 'field__error';
    err.textContent = msg;
    (el.closest('.field, .check, .options') || el).after(err);
  }
  const first = $('.is-invalid', form);
  if (first) first.focus();
}

renderHeader();
renderFooter();
initReveal();
updateCounters();
cookieBanner();
