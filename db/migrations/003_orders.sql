-- Неделя 7: заказы
CREATE TABLE orders (
  id              INTEGER PRIMARY KEY,
  user_id         INTEGER REFERENCES users(id) ON DELETE SET NULL,
  access_token    TEXT NOT NULL,
  customer_name   TEXT NOT NULL,
  phone           TEXT NOT NULL,
  email           TEXT NOT NULL,
  zone            TEXT NOT NULL,
  city            TEXT,
  address         TEXT,
  delivery_method TEXT NOT NULL,
  delivery_name   TEXT NOT NULL,
  delivery_cost   REAL NOT NULL DEFAULT 0,
  delivery_days   TEXT,
  payment_method  TEXT NOT NULL CHECK (payment_method IN ('card', 'cod')),
  payment_status  TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'cod')),
  card_last4      TEXT,
  status          TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'processing', 'shipped', 'done', 'cancelled')),
  subtotal        REAL NOT NULL,
  total           REAL NOT NULL,
  comment         TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  paid_at         TEXT
);

CREATE TABLE order_items (
  id         INTEGER PRIMARY KEY,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  name       TEXT NOT NULL,
  price      REAL NOT NULL,
  qty        INTEGER NOT NULL CHECK (qty > 0)
);

CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_order_items_order ON order_items(order_id);
