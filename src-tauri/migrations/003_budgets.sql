CREATE TABLE budgets (
    month TEXT NOT NULL
        CHECK(length(month) = 7),

    category_id INTEGER NOT NULL,

    amount INTEGER NOT NULL
        CHECK(
            typeof(amount) = 'integer'
            AND amount BETWEEN 1 AND 999999999999
        ),

    PRIMARY KEY(month, category_id),

    FOREIGN KEY(category_id)
        REFERENCES categories(id)
        ON DELETE RESTRICT
);

PRAGMA user_version = 3;