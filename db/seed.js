// Заполнение базы тестовыми данными.
// npm run reset-db — удалить базу и создать заново.
const fs = require('fs');
const path = require('path');

if (require.main === module && process.argv.includes('--reset')) {
  const file = process.env.DB_PATH || path.join(__dirname, 'shop.db');
  for (const f of [file, file + '-wal', file + '-shm']) fs.rmSync(f, { force: true });
  console.log('База удалена');
}

const { db, migrate, tx, searchText } = require('./db');
const data = require('./seed-data.json');
const { hashPassword } = require('../lib/auth');

function seedCatalog() {
  if (db.prepare('SELECT COUNT(*) AS c FROM products').get().c > 0) return;
  tx(() => {
    const insCat = db.prepare('INSERT INTO categories (slug, name, parent_id, sort) VALUES (?, ?, ?, ?)');
    const ids = {};
    data.categories.forEach((c, i) => {
      ids[c.slug] = insCat.run(c.slug, c.name, c.parent ? ids[c.parent] : null, i).lastInsertRowid;
    });
    const insP = db.prepare(`INSERT INTO products
      (id, category_id, sku, name, price, old_price, size_cm, material, filler, brand, age_min, description, stock, is_new, popularity, search_text)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    const insImg = db.prepare('INSERT INTO product_images (product_id, path, sort) VALUES (?, ?, ?)');
    for (const p of data.products) {
      insP.run(p.id, ids[p.category], p.sku, p.name, p.price, p.old_price ?? null, p.size_cm, p.material, p.filler,
        p.brand, p.age_min, p.description, p.stock, p.is_new, p.popularity, searchText(p.name, p.sku, p.brand));
      p.images.forEach((img, i) => insImg.run(p.id, img, i));
    }
  });
  console.log(`Добавлено товаров: ${data.products.length}`);
}

function seedUsers() {
  if (db.prepare('SELECT COUNT(*) AS c FROM users').get().c > 0) return;
  const ins = db.prepare('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)');
  ins.run('Администратор', 'admin@krym-toys.ru', '+79787184595', 'scrypt$b39def27a427530bda90465b5ffd2a65$3c92284b7aacbc67561e656a111723e8e6b6b50d4b00c142414f16bc0c559422594627df12cf2ed135c7d0482eb46b974478c282ec731932d38b595a182dea27', 'admin');
  ins.run('Анна Покупатель', 'user@krym-toys.ru', '+79780000000', hashPassword('user1234'), 'user');
  console.log('Созданы учётные записи администратора и покупателя');
}

function seedReviews() {
  if (db.prepare('SELECT COUNT(*) AS c FROM reviews').get().c > 0) return;
  const authors = ['Мария', 'Елена К.', 'Ольга', 'Дмитрий', 'Светлана', 'Ирина П.', 'Алексей', 'Наталья', 'Юлия', 'Татьяна'];
  const texts = [
    [5, 'Очень мягкая и аккуратно сшитая игрушка, ребёнок не выпускает из рук. Швы ровные, ничего не торчит.'],
    [5, 'Покупали в подарок племяннице — восторг! Видно, что сделано с душой, а не на конвейере.'],
    [4, 'Хорошее качество, приятный материал. Чуть меньше, чем ожидала по фото, но всё равно очень милая.'],
    [5, 'Заказывали доставку в Москву через СДЭК, пришло за 5 дней, упаковано отлично.'],
    [4, 'Игрушка понравилась, после стирки не потеряла вид. Минус звезда за долгий ответ менеджера.'],
    [5, 'Берём уже третью игрушку этой фабрики, всё отлично. Поддерживаем крымское производство!'],
    [3, 'В целом нормально, но цвет немного отличается от фотографии.'],
  ];
  const products = db.prepare('SELECT id FROM products ORDER BY popularity DESC LIMIT 30').all();
  const ins = db.prepare(`INSERT INTO reviews (product_id, author_name, rating, text, status, created_at, moderated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?))`);
  tx(() => {
    products.forEach((p, i) => {
      const n = 1 + (i % 3);
      for (let k = 0; k < n; k++) {
        const [rating, text] = texts[(i + k * 3) % texts.length];
        const ago = `-${(i * 3 + k * 7) % 60 + 1} days`;
        ins.run(p.id, authors[(i + k) % authors.length], rating, text, 'approved', ago, ago);
      }
    });
    // Два отзыва ждут модерации — для демонстрации админ-панели
    const pend = db.prepare(`INSERT INTO reviews (product_id, author_name, rating, text, status, flags) VALUES (?, ?, ?, ?, 'pending', ?)`);
    pend.run(products[0].id, 'Гость', 5, 'Отличная игрушка! Пишите мне в телеграм t.me/sale_toys, продам дешевле', 'ссылка; реклама');
    pend.run(products[1].id, 'Кирилл', 4, 'Сыну понравился, мягкий и большой. Рекомендую.', null);
  });
  console.log('Добавлены демонстрационные отзывы');
}

function seed() {
  migrate();
  seedCatalog();
  seedUsers();
  seedReviews();
}

if (require.main === module) seed();
module.exports = seed;
