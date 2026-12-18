-- Неделя 2: каталог товаров
CREATE TABLE categories (
  id        INTEGER PRIMARY KEY,
  parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  slug      TEXT NOT NULL UNIQUE,
  name      TEXT NOT NULL,
  sort      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE products (
  id          INTEGER PRIMARY KEY,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  sku         TEXT,
  name        TEXT NOT NULL,
  price       REAL NOT NULL CHECK (price >= 0),
  old_price   REAL,
  size_cm     INTEGER,
  material    TEXT,
  filler      TEXT,
  brand       TEXT,
  age_min     INTEGER NOT NULL DEFAULT 3,
  description TEXT,
  stock       INTEGER NOT NULL DEFAULT 0,
  is_active   INTEGER NOT NULL DEFAULT 1,
  is_new      INTEGER NOT NULL DEFAULT 0,
  popularity  INTEGER NOT NULL DEFAULT 0,
  search_text TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE product_images (
  id         INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  path       TEXT NOT NULL,
  sort       INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_price ON products(price);
CREATE INDEX idx_images_product ON product_images(product_id);
