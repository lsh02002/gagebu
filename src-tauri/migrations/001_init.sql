CREATE TABLE categories (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('INCOME', 'EXPENSE')),
    UNIQUE(kind, name),
    UNIQUE(id, kind)
);

CREATE TABLE transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_date TEXT NOT NULL CHECK(length(transaction_date) = 10),
    kind TEXT NOT NULL CHECK(kind IN ('INCOME', 'EXPENSE')),
    category_id INTEGER NOT NULL,
    amount INTEGER NOT NULL CHECK(typeof(amount) = 'integer' AND amount BETWEEN 1 AND 999999999999),
    note TEXT NOT NULL DEFAULT '' CHECK(length(note) <= 100),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(category_id, kind) REFERENCES categories(id, kind)
);

CREATE INDEX idx_transactions_date ON transactions(transaction_date DESC, id DESC);

INSERT INTO categories(id, name, kind) VALUES
    (1, '급여', 'INCOME'),
    (2, '기타 수입', 'INCOME'),
    (3, '식비', 'EXPENSE'),
    (4, '교통', 'EXPENSE'),
    (5, '생활', 'EXPENSE'),
    (6, '주거', 'EXPENSE'),
    (7, '의료', 'EXPENSE'),
    (8, '문화·취미', 'EXPENSE'),
    (9, '기타 지출', 'EXPENSE');

PRAGMA user_version = 1;
