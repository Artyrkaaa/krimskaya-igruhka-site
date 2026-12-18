// Страница товара: галерея, цена, описание, характеристики, возраст
const id = Number(qs().get('id'));
const root = $('#product-root');

async function init() {
  let p;
  try { p = await API.get(`/api/products/${id}`); }
  catch {
    root.innerHTML = `<div class="section empty"><h1>Товар не найден</h1><p class="muted">Возможно, он снят с продажи.</p><a class="btn" href="/catalog">В каталог</a></div>`;
    return;
  }
  document.title = `${p.name} — купить за ${formatPrice(p.price)} | Крымская игрушка`;
  const images = p.images.length ? p.images : [{ path: '/img/no-photo.svg' }];
  const inStock = p.stock > 0;
  root.innerHTML = `
    <nav class="breadcrumbs" aria-label="Хлебные крошки"><a href="/">Главная</a><span><a href="/catalog">Каталог</a></span>
      ${p.parent_slug ? `<span><a href="/catalog?category=${p.parent_slug}">${esc(p.parent_name)}</a></span>` : ''}
      ${p.category_slug ? `<span><a href="/catalog?category=${p.category_slug}">${esc(p.category_name)}</a></span>` : ''}</nav>
    <div class="product">
      <div class="gallery">
        <div class="gallery__main">
          <img id="main-img" src="${esc(images[0].path)}" alt="${esc(p.name)}" width="800" height="800">
          ${images.length > 1 ? `<button class="icon-btn gallery__nav gallery__nav--prev" data-step="-1" aria-label="Предыдущее фото">${icon('chevronLeft')}</button>
          <button class="icon-btn gallery__nav gallery__nav--next" data-step="1" aria-label="Следующее фото">${icon('chevronRight')}</button>` : ''}
        </div>
        ${images.length > 1 ? `<div class="gallery__thumbs">${images.map((im, i) => `<button data-i="${i}" class="${i === 0 ? 'is-active' : ''}" aria-label="Фото ${i + 1}"><img src="${esc(im.path)}" alt=""></button>`).join('')}</div>` : ''}
      </div>
      <div class="product__info">
        ${p.is_new ? '<span class="label label--new" style="display:inline-block;margin-bottom:10px">Новинка</span>' : ''}
        <h1>${esc(p.name)}</h1>
        <div class="product__sku">
          <span>Артикул: ${esc(p.sku || '—')}</span>
          <a class="rating-line" href="#reviews" data-tab-link="reviews">${p.rating ? `${stars(p.rating)} ${p.rating}` : stars(0)} · ${p.reviews_count} ${plural(p.reviews_count, 'отзыв', 'отзыва', 'отзывов')}</a>
        </div>
        <div class="product__price">${formatPrice(p.price)}${p.old_price ? `<s>${formatPrice(p.old_price)}</s>` : ''}</div>
        <span class="stock ${inStock ? 'stock--in' : 'stock--out'}">${inStock ? `В наличии: ${p.stock} шт.` : 'Нет в наличии — можно заказать пошив'}</span>
        <div class="age-badge"><b>${p.age_min}+</b><span>Возрастное ограничение: ${p.age_min === 0 ? 'подходит детям с рождения' : `для детей старше ${p.age_min} лет — содержит мелкие детали`}</span></div>
        <div class="buy">
          ${inStock ? `<div class="qty" aria-label="Количество">
            <button type="button" id="minus" aria-label="Уменьшить">−</button>
            <input id="qty" type="number" value="1" min="1" max="${p.stock}" aria-label="Количество">
            <button type="button" id="plus" aria-label="Увеличить">+</button>
          </div>
          <button class="btn" id="add-cart">${icon('cart')} В корзину</button>` : ''}
          <button class="btn btn--ghost" data-fav-id="${p.id}" style="flex:0 0 auto">${icon('heart')} <span>В избранное</span></button>
        </div>
        <ul class="perks">
          <li>${icon('hand')}<span>Сшито вручную в Евпатории из отечественного сертифицированного сырья</span></li>
          <li>${icon('truck')}<span>Доставка по всей России: СДЭК, Почта России, курьер по Крыму, самовывоз</span></li>
          <li>${icon('box')}<span>Опт от 10 шт. — скидки, детским садам и школам — особые условия</span></li>
        </ul>
      </div>
    </div>

    <section class="section" style="padding-top:16px">
      <div class="tabs" role="tablist">
        <button role="tab" data-tab="desc" class="is-active" aria-selected="true">Описание</button>
        <button role="tab" data-tab="specs" aria-selected="false">Характеристики</button>
        <button role="tab" data-tab="reviews" id="reviews" aria-selected="false">Отзывы (${p.reviews_count})</button>
      </div>
      <div data-panel="desc" class="prose"><p>${esc(p.description || 'Описание скоро появится.')}</p></div>
      <div data-panel="specs" hidden><table class="specs"><tbody>${p.specs.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>
      <div data-panel="reviews" hidden id="reviews-panel"></div>
    </section>

    ${p.related.length ? `<section class="section" style="padding-top:0"><div class="section__head"><h2>Похожие игрушки</h2></div>
      <div class="grid grid--4">${p.related.map(productCard).join('')}</div></section>` : ''}`;

  // Галерея
  let current = 0;
  const show = i => {
    current = (i + images.length) % images.length;
    $('#main-img').src = images[current].path;
    $$('.gallery__thumbs button').forEach((b, k) => b.classList.toggle('is-active', k === current));
  };
  $$('.gallery__thumbs button').forEach(b => b.addEventListener('click', () => show(+b.dataset.i)));
  $$('[data-step]').forEach(b => b.addEventListener('click', () => show(current + +b.dataset.step)));
  // свайп на телефоне
  let x0 = null;
  $('.gallery__main').addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  $('.gallery__main').addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(current + (dx < 0 ? 1 : -1)); x0 = null; });

  // Вкладки
  const openTab = name => {
    $$('[data-tab]').forEach(b => { b.classList.toggle('is-active', b.dataset.tab === name); b.setAttribute('aria-selected', b.dataset.tab === name); });
    $$('[data-panel]').forEach(pn => { pn.hidden = pn.dataset.panel !== name; });
  };
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => openTab(b.dataset.tab)));
  $$('[data-tab-link]').forEach(a => a.addEventListener('click', () => openTab(a.dataset.tabLink)));

  // Количество и корзина
  if (inStock) {
    const input = $('#qty');
    const clamp = () => { input.value = Math.max(1, Math.min(p.stock, parseInt(input.value) || 1)); $('#minus').disabled = +input.value <= 1; $('#plus').disabled = +input.value >= p.stock; };
    $('#minus').onclick = () => { input.value = +input.value - 1; clamp(); };
    $('#plus').onclick = () => { input.value = +input.value + 1; clamp(); };
    input.onchange = clamp;
    clamp();
    $('#add-cart').onclick = () => {
      const already = Cart.qty(p.id);
      if (already + +input.value > p.stock) return toast(`Больше ${p.stock} шт. добавить нельзя — в корзине уже ${already}`, 'err');
      Cart.add(p.id, +input.value, p.stock);
      toast(`«${esc(p.name)}» × ${input.value} — в <a href="/cart">корзине</a>`);
    };
  }
  const favText = () => { const s = $('[data-fav-id] span'); if (s) s.textContent = Fav.has(p.id) ? 'В избранном' : 'В избранное'; };
  document.addEventListener('store:change', favText);
  favText();
  refreshUI();
  loadReviews(p);
}

function plural(n, one, few, many) { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? one : m >= 2 && m <= 4 && (h < 12 || h > 14) ? few : many; }

// ---------- Отзывы ----------
async function loadReviews(p) {
  const box = $('#reviews-panel');
  const r = await API.get(`/api/products/${p.id}/reviews`);
  await userReady;
  const max = Math.max(1, ...r.dist.map(d => d.count));
  let form;
  if (!currentUser) form = `<div class="notice">Чтобы оставить отзыв, <a href="/login?next=${encodeURIComponent(location.pathname + location.search)}">войдите</a> или <a href="/register">зарегистрируйтесь</a>.</div>`;
  else if (r.mine) form = `<div class="notice ${r.mine === 'approved' ? 'notice--ok' : r.mine === 'rejected' ? 'notice--err' : ''}">Ваш отзыв ${r.mine === 'approved' ? 'опубликован' : r.mine === 'rejected' ? 'отклонён модератором' : 'на модерации'}.</div>`;
  else form = `<form class="panel" id="review-form" style="margin-top:20px">
      <h3>Оставить отзыв</h3>
      <div class="field"><span class="field__label" id="rate-label">Ваша оценка</span>
        <div class="star-input" role="radiogroup" aria-labelledby="rate-label">${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="rating" id="r${n}" value="${n}"><label for="r${n}" title="${n}">${icon('star', 'fill="currentColor"')}<span class="visually-hidden">${n} из 5</span></label>`).join('')}</div></div>
      <div class="field"><label for="review-text">Отзыв</label><textarea class="textarea" id="review-text" name="text" minlength="10" maxlength="2000" required placeholder="Расскажите о качестве, размере, впечатлениях ребёнка…"></textarea></div>
      <p class="muted small">Отзывы публикуются после проверки модератором. Запрещены ссылки, контакты, реклама и нецензурная лексика.</p>
      <button class="btn">Отправить на модерацию</button>
    </form>`;
  box.innerHTML = `<div class="reviews">
    <div class="rating-box">
      <div class="rating-box__avg">${r.avg ?? '—'}</div>
      ${stars(r.avg || 0, 'stars--lg')}
      <div class="muted small">${r.count} ${plural(r.count, 'отзыв', 'отзыва', 'отзывов')}</div>
      <div class="dist">${r.dist.map(d => `<div><span>${d.star} ★</span><i><b style="width:${d.count / max * 100}%"></b></i><span>${d.count}</span></div>`).join('')}</div>
    </div>
    <div>
      ${r.items.length ? r.items.map(rv => `<article class="review">
        <div class="review__head"><b>${esc(rv.author_name)}</b>${stars(rv.rating)}<span class="muted small">${formatDate(rv.created_at)}</span></div>
        <p>${esc(rv.text)}</p></article>`).join('') : '<p class="muted">Отзывов пока нет — будьте первым!</p>'}
      ${form}
    </div>
  </div>`;
  const f = $('#review-form');
  if (f) f.addEventListener('submit', async e => {
    e.preventDefault();
    const rating = Number(f.querySelector('input[name="rating"]:checked')?.value);
    if (!rating) return toast('Поставьте оценку', 'err');
    try {
      const res = await API.post(`/api/products/${p.id}/reviews`, { rating, text: f.text.value });
      toast(res.message, res.status === 'rejected' ? 'err' : '');
      loadReviews(p);
    } catch (err) { toast(esc(err.message), 'err'); }
  });
}

init();
