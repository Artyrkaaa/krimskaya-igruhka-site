-- Неделя 8: отзывы и рейтинг с модерацией
CREATE TABLE reviews (
  id          INTEGER PRIMARY KEY,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  flags       TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  moderated_at TEXT
);
CREATE INDEX idx_reviews_product ON reviews(product_id, status);
