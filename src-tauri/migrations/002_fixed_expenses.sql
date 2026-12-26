CREATE TABLE fixed_expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    name TEXT NOT NULL
        CHECK(length(name) BETWEEN 1 AND 60),

    category_id INTEGER NOT NULL,

    amount INTEGER NOT NULL
        CHECK(amount BETWEEN 1 AND 999999999999),

    day_of_month INTEGER NOT NULL
        CHECK(day_of_month BETWEEN 1 AND 31),

    start_month TEXT NOT NULL
        CHECK(length(start_month) = 7),

    active INTEGER NOT NULL DEFAULT 1
        CHECK(active IN (0, 1)),

    FOREIGN KEY(category_id)
        REFERENCES categories(id)
        ON DELETE RESTRICT
);

CREATE TABLE fixed_expense_runs (
    fixed_expense_id INTEGER NOT NULL,
    month TEXT NOT NULL,
    transaction_id INTEGER,

    PRIMARY KEY(fixed_expense_id, month),

    FOREIGN KEY(fixed_expense_id)
        REFERENCES fixed_expenses(id)
        ON DELETE RESTRICT,

    FOREIGN KEY(transaction_id)
        REFERENCES transactions(id)
        ON DELETE SET NULL
);

PRAGMA user_version = 2;