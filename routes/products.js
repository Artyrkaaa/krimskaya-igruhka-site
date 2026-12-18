// API каталога: категории, список товаров, фильтры, карточка товара
const router = require('express').Router();
const { db, searchText } = require('../db/db');

// Группы размеров для фильтра «Размер»
const SIZE_GROUPS = [
  { key: 's', label: 'Маленькие — до 20 см', min: 0, max: 20 },
  { key: 'm', label: 'Средние — 21–35 см', min: 21, max: 35 },
  { key: 'l', label: 'Большие — 36–50 см', min: 36, max: 50 },
  { key: 'xl', label: 'Огромные — больше 50 см', min: 51, max: 10000 },
];
const list = v => (v ? String(v).split(',').map(s => s.trim()).filter(Boolean) : []);

// id категории и всех её подкатегорий
function categoryIds(slug) {
  const cat = db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug);
  if (!cat) return [];
  return [cat.id, ...db.prepare('SELECT id FROM categories WHERE parent_id = ?').all(cat.id).map(r => r.id)];
}

// Собирает WHERE по параметрам запроса
function buildWhere(q, { facets = false } = {}) {
  const where = ['p.is_active = 1'];
  const params = [];
  if (q.category) {
    const ids = categoryIds(q.category);
    where.push(ids.length ? `p.category_id IN (${ids.map(() => '?').join(',')})` : '0');
    params.push(...ids);
  }
  if (q.q) {
    where.push('p.search_text LIKE ?');
    params.push(`%${searchText(String(q.q))}%`);
  }
  if (facets) return { where, params }; // для подсчёта вариантов фильтров учитываем только категорию и поиск
  if (q.price_min) { where.push('p.price >= ?'); params.push(Number(q.price_min)); }
  if (q.price_max) { where.push('p.price <= ?'); params.push(Number(q.price_max)); }
  const sizes = SIZE_GROUPS.filter(g => list(q.size).includes(g.key));
  if (sizes.length) {
    where.push('(' + sizes.map(() => '(p.size_cm BETWEEN ? AND ?)').join(' OR ') + ')');
    sizes.forEach(g => params.push(g.min, g.max));
  }
  for (const [param, column] of [['material', 'material'], ['brand', 'brand']]) {
    const values = list(q[param]);
    if (values.length) { where.push(`p.${column} IN (${values.map(() => '?').join(',')})`); params.push(...values); }
  }
  if (q.age !== undefined && q.age !== '') { where.push('p.age_min <= ?'); params.push(Number(q.age)); }
  if (q.in_stock === '1') where.push('p.stock > 0');
  return { where, params };
}

const SELECT = `SELECT p.id, p.name, p.sku, p.price, p.old_price, p.size_cm, p.material, p.brand, p.age_min, p.stock, p.is_new,
  c.name AS category_name, c.slug AS category_slug,
  (SELECT path FROM product_images i WHERE i.product_id = p.id ORDER BY i.sort, i.id LIMIT 1) AS image
  , (SELECT ROUND(AVG(rating), 1) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating
  , (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS reviews_count
  FROM products p LEFT JOIN categories c ON c.id = p.category_id`;

const SORTS = {
  popular: 'p.popularity DESC, p.id DESC',
  price_asc: 'p.price ASC',
  price_desc: 'p.price DESC',
  new: 'p.is_new DESC, p.created_at DESC, p.id DESC',
  name: 'p.name COLLATE NOCASE ASC',
  rating: 'rating IS NULL, rating DESC, reviews_count DESC',
};

// Дерево категорий с количеством товаров
router.get('/categories', (req, res) => {
  const cats = db.prepare(`SELECT c.id, c.slug, c.name, c.parent_id,
      (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS own
    FROM categories c ORDER BY c.sort`).all();
  const roots = cats.filter(c => !c.parent_id).map(r => {
    const children = cats.filter(c => c.parent_id === r.id).map(c => ({ slug: c.slug, name: c.name, count: c.own }));
    return { slug: r.slug, name: r.name, count: r.own + children.reduce((s, c) => s + c.count, 0), children: children.filter(c => c.count > 0) };
  });
  res.json(roots);
});

// Список товаров: ?category=&q=&sort=&page=&limit= (+ фильтры)
router.get('/products', (req, res) => {
  const { where, params } = buildWhere(req.query);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 12, 1), 48);
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const order = SORTS[req.query.sort] || SORTS.popular;
  const sqlWhere = 'WHERE ' + where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS c FROM products p ${sqlWhere}`).get(...params).c;
  const items = db.prepare(`${SELECT} ${sqlWhere} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...params, limit, (page - 1) * limit);
  res.json({ items, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});

// Несколько товаров по id — для корзины и избранного: /api/products/by-ids?ids=1,2,3
router.get('/products/by-ids', (req, res) => {
  const ids = String(req.query.ids || '').split(',').map(Number).filter(Boolean).slice(0, 100);
  if (!ids.length) return res.json([]);
  res.json(db.prepare(`${SELECT} WHERE p.is_active = 1 AND p.id IN (${ids.map(() => '?').join(',')})`).all(...ids));
});

// Варианты фильтров с количеством товаров
router.get('/filters', (req, res) => {
  const { where, params } = buildWhere(req.query, { facets: true });
  const w = 'WHERE ' + where.join(' AND ');
  const price = db.prepare(`SELECT MIN(price) AS min, MAX(price) AS max FROM products p ${w}`).get(...params);
  const facet = col => db.prepare(`SELECT p.${col} AS value, COUNT(*) AS count FROM products p ${w} AND p.${col} IS NOT NULL GROUP BY p.${col} ORDER BY count DESC`).all(...params);
  const sizes = SIZE_GROUPS.map(g => ({
    value: g.key, label: g.label,
    count: db.prepare(`SELECT COUNT(*) AS c FROM products p ${w} AND p.size_cm BETWEEN ? AND ?`).get(...params, g.min, g.max).c,
  })).filter(s => s.count > 0);
  res.json({ price: { min: Math.floor(price.min || 0), max: Math.ceil(price.max || 0) }, sizes, materials: facet('material'), brands: facet('brand'), ages: facet('age_min') });
});

// Карточка товара
router.get('/products/:id', (req, res) => {
  const product = db.prepare(`SELECT p.*, c.name AS category_name, c.slug AS category_slug, pc.name AS parent_name, pc.slug AS parent_slug
    FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN categories pc ON pc.id = c.parent_id
    WHERE p.id = ? AND p.is_active = 1`).get(Number(req.params.id));
  if (!product) return res.status(404).json({ error: 'Товар не найден' });
  delete product.search_text;
  product.images = db.prepare('SELECT id, path FROM product_images WHERE product_id = ? ORDER BY sort, id').all(product.id);
  product.specs = [
    ['Артикул', product.sku],
    ['Высота', product.size_cm ? `${product.size_cm} см` : null],
    ['Материал', product.material],
    ['Наполнитель', product.filler],
    ['Бренд / серия', product.brand],
    ['Возраст', `${product.age_min}+`],
    ['Производство', 'Россия, Республика Крым, г. Евпатория'],
    ['Уход', 'Ручная стирка при 30 °C, не отжимать'],
  ].filter(([, v]) => v);
  const r = db.prepare(`SELECT ROUND(AVG(rating), 1) AS rating, COUNT(*) AS cnt FROM reviews WHERE product_id = ? AND status = 'approved'`).get(product.id);
  product.rating = r.rating;
  product.reviews_count = r.cnt;
  product.related = db.prepare(`${SELECT} WHERE p.is_active = 1 AND p.category_id = ? AND p.id <> ? ORDER BY p.popularity DESC LIMIT 4`)
    .all(product.category_id, product.id);
  if (product.related.length < 4) {
    product.related.push(...db.prepare(`${SELECT} WHERE p.is_active = 1 AND p.id <> ? AND p.category_id <> ? ORDER BY p.popularity DESC LIMIT ?`)
      .all(product.id, product.category_id ?? 0, 4 - product.related.length));
  }
  db.prepare('UPDATE products SET popularity = popularity + 1 WHERE id = ?').run(product.id);
  res.json(product);
});


module.exports = router;
