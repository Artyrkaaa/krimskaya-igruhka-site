// Каталог: категории, поиск, сортировка, пагинация
// + фильтры по цене, размеру, материалу, бренду и возрасту
// Состояние хранится в адресной строке — ссылкой на отфильтрованный каталог можно поделиться.
const state = Object.fromEntries(qs());
let categories = [];

function setState(patch, { resetPage = true } = {}) {
  Object.assign(state, patch);
  if (resetPage) delete state.page;
  for (const k of Object.keys(state)) if (state[k] === '' || state[k] == null) delete state[k];
  history.replaceState(null, '', '/catalog' + (Object.keys(state).length ? '?' + new URLSearchParams(state) : ''));
  load();
}

function findCategory(slug) {
  for (const c of categories) {
    if (c.slug === slug) return { cat: c, parent: null };
    const ch = c.children.find(x => x.slug === slug);
    if (ch) return { cat: ch, parent: c };
  }
  return { cat: null, parent: null };
}

function renderCategories() {
  const link = (c, cls = '') => `<a href="/catalog?category=${c.slug}" data-cat="${c.slug}" class="${cls} ${state.category === c.slug ? 'is-active' : ''}">${esc(c.name)} <small>${c.count}</small></a>`;
  $('#cat-list').innerHTML = `<li><a href="/catalog" data-cat="" class="${!state.category ? 'is-active' : ''}">Все товары</a></li>` +
    categories.map(c => `<li>${link(c)}${(state.category === c.slug || c.children.some(x => x.slug === state.category))
      ? `<ul class="cat-list">${c.children.map(ch => `<li>${link(ch)}</li>`).join('')}</ul>` : ''}</li>`).join('');

  const { cat, parent } = findCategory(state.category);
  const root = parent || cat;
  $('#title').textContent = state.q ? `Поиск: «${state.q}»` : cat ? cat.name : 'Каталог';
  document.title = `${cat ? cat.name : 'Каталог'} — Крымская игрушка`;
  $('#breadcrumbs').innerHTML = `<a href="/">Главная</a>` + (cat ? `<span><a href="/catalog">Каталог</a></span>` : '<span>Каталог</span>') +
    (parent ? `<span><a href="/catalog?category=${parent.slug}">${esc(parent.name)}</a></span>` : '') + (cat ? `<span>${esc(cat.name)}</span>` : '');
  // Подкатегории «чипсами» — удобно на телефоне
  const chips = root ? root.children : categories;
  $('#subcats').innerHTML = chips.map(c => `<a class="chip ${state.category === c.slug ? 'is-active' : ''}" href="/catalog?category=${c.slug}" data-cat="${c.slug}">${esc(c.name)}</a>`).join('');
}

// Клик по категории без перезагрузки страницы
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-cat]');
  if (!a || !a.closest('#cat-list, #subcats')) return;
  e.preventDefault();
  clearFilters(false);
  setState({ category: a.dataset.cat, q: '' });
  renderCategories();
  $('#sidebar').classList.remove('is-open');
});

async function load() {
  const box = $('#products');
  box.innerHTML = skeletons(6);
  try {
    const params = new URLSearchParams({ ...state, limit: 12 });
    const r = await API.get('/api/products?' + params);
    $('#total').textContent = `Найдено: ${r.total}`;
    box.innerHTML = r.items.length ? r.items.map(productCard).join('') :
      `<div class="empty" style="grid-column:1/-1">${icon('search')}<h3>Ничего не нашлось</h3><p class="muted">Попробуйте изменить запрос или сбросить фильтры.</p><a class="btn btn--outline" href="/catalog">Весь каталог</a></div>`;
    renderPagination(r.page, r.pages);
    refreshUI();
    loadFilters();
    renderActiveFilters();
  } catch (e) {
    box.innerHTML = `<div class="empty" style="grid-column:1/-1"><h3>Ошибка загрузки</h3><p class="muted">${esc(e.message)}</p></div>`;
  }
}

function renderPagination(page, pages) {
  const el = $('#pagination');
  if (pages <= 1) { el.innerHTML = ''; return; }
  const nums = [];
  for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…');
  el.innerHTML = nums.map(n => n === '…' ? '<span style="padding:10px">…</span>' :
    `<button data-page="${n}" class="${n === page ? 'is-active' : ''}" ${n === page ? 'aria-current="page"' : ''} aria-label="Страница ${n}">${n}</button>`).join('');
}
$('#pagination').addEventListener('click', e => {
  const b = e.target.closest('[data-page]');
  if (!b) return;
  setState({ page: b.dataset.page }, { resetPage: false });
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

$('#sort').value = state.sort || 'popular';
$('#sort').addEventListener('change', e => setState({ sort: e.target.value === 'popular' ? '' : e.target.value }));

// ---------- Фильтры ----------
const form = $('#filters');
const LIST_FILTERS = { size: '#f-size', material: '#f-material', brand: '#f-brand' };
const selected = key => (state[key] ? state[key].split(',') : []);

async function loadFilters() {
  const params = new URLSearchParams();
  if (state.category) params.set('category', state.category);
  if (state.q) params.set('q', state.q);
  const f = await API.get('/api/filters?' + params);
  form.price_min.placeholder = `от ${f.price.min}`;
  form.price_max.placeholder = `до ${f.price.max}`;
  const opts = (key, items) => {
    const sel = selected(key);
    $(LIST_FILTERS[key]).innerHTML = items.length ? items.map(o => `<label class="check"><input type="checkbox" name="${key}" value="${esc(o.value)}" ${sel.includes(String(o.value)) ? 'checked' : ''}>
      <span>${esc(o.label || o.value)} <small>${o.count}</small></span></label>`).join('') : '<p class="muted small">Нет вариантов</p>';
  };
  opts('size', f.sizes);
  opts('material', f.materials);
  opts('brand', f.brands);
}

function fillForm() {
  form.price_min.value = state.price_min || '';
  form.price_max.value = state.price_max || '';
  $$('input[name="age"]', form).forEach(r => { r.checked = r.value === (state.age || ''); });
  form.in_stock.checked = state.in_stock === '1';
}

function readForm() {
  const patch = {
    price_min: form.price_min.value, price_max: form.price_max.value,
    age: form.querySelector('input[name="age"]:checked')?.value || '',
    in_stock: form.in_stock.checked ? '1' : '',
  };
  for (const key of Object.keys(LIST_FILTERS)) patch[key] = $$(`input[name="${key}"]:checked`, form).map(i => i.value).join(',');
  return patch;
}

let timer;
form.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => setState(readForm()), 400); });
form.addEventListener('submit', e => e.preventDefault());

function clearFilters(reload = true) {
  for (const k of ['price_min', 'price_max', 'age', 'in_stock', ...Object.keys(LIST_FILTERS)]) delete state[k];
  fillForm();
  if (reload) setState({});
}
$('#reset-filters').addEventListener('click', () => clearFilters());

// Плашки выбранных фильтров с возможностью снять каждый
function renderActiveFilters() {
  const chips = [];
  if (state.price_min) chips.push(['price_min', null, `от ${state.price_min} ₽`]);
  if (state.price_max) chips.push(['price_max', null, `до ${state.price_max} ₽`]);
  const sizeLabels = { s: 'до 20 см', m: '21–35 см', l: '36–50 см', xl: 'больше 50 см' };
  for (const key of Object.keys(LIST_FILTERS)) selected(key).forEach(v => chips.push([key, v, key === 'size' ? sizeLabels[v] : v]));
  if (state.age) chips.push(['age', null, `${state.age}+`]);
  if (state.in_stock) chips.push(['in_stock', null, 'в наличии']);
  $('#active-filters').innerHTML = chips.map(([k, v, t]) => `<button type="button" data-k="${k}" data-v="${esc(v ?? '')}" aria-label="Убрать фильтр ${esc(t)}">${esc(t)} ✕</button>`).join('');
}
$('#active-filters').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const { k, v } = b.dataset;
  const patch = { [k]: v ? selected(k).filter(x => x !== v).join(',') : '' };
  setState(patch);
  fillForm();
});

// Мобильная панель фильтров
$('#close-filters').innerHTML = icon('close');
$('#open-filters').addEventListener('click', () => $('#sidebar').classList.add('is-open'));
$('#close-filters').addEventListener('click', () => $('#sidebar').classList.remove('is-open'));
$('#apply-filters').addEventListener('click', () => { setState(readForm()); $('#sidebar').classList.remove('is-open'); });
fillForm();

API.get('/api/categories').then(c => { categories = c; renderCategories(); });
load();
