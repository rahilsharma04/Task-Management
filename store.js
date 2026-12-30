import { DatabaseSync } from 'node:sqlite';

export function openStore(file = 'tasks.db') {
    const db = new DatabaseSync(file);

    db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = FULL;
        PRAGMA busy_timeout = 2000;

        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL CHECK(length(trim(title)) > 0),
            status TEXT NOT NULL DEFAULT 'To do'
                CHECK(status IN ('To do', 'In progress', 'Done')),
            created_at TEXT NOT NULL,
            version INTEGER NOT NULL DEFAULT 1
        ) STRICT;
    `);
    const schemaVersion = db.prepare(
    "PRAGMA user_version"
).get().user_version;

if (schemaVersion === 0) {

    const columns = db.prepare(
        "PRAGMA table_info(tasks)"
    ).all();

    const hasVersion = columns.some(
        column => column.name === "version"
    );

    db.exec("BEGIN IMMEDIATE");

    try {
        if (!hasVersion) {
            db.exec(`
                ALTER TABLE tasks
                ADD COLUMN version INTEGER
                NOT NULL DEFAULT 1;
            `);
        }

        db.exec("PRAGMA user_version = 1");
        db.exec("COMMIT");

    } catch (error) {
        db.exec("ROLLBACK");
        throw error;
    }
}

    const add = db.prepare(`
    INSERT INTO tasks (id, title, status, created_at)
    VALUES (?, ?, ?, ?)
`);

const move = db.prepare(`
    UPDATE tasks
    SET status = ?, version = version + 1
    WHERE id = ? AND version = ?
`);

const all = db.prepare(`
    SELECT * FROM tasks ORDER BY id
`);
const create = db.prepare(`
    INSERT INTO tasks (title, created_at)
    VALUES (?, ?)
    RETURNING *
`);

const find = db.prepare(`
    SELECT * FROM tasks WHERE id = ?
`);

const remove = db.prepare(`
    DELETE FROM tasks WHERE id = ?
`);

return { db, add, move, all, create, find, remove };
}

export function seed({ db, add }, titles) {
    db.exec("BEGIN IMMEDIATE");

    try {
        titles.forEach((title, i) => {
            add.run(
                i + 1,
                title.trim(),
                "To do",
                new Date().toISOString()
            );
        });

        db.exec("COMMIT");

    } catch (error) {
        db.exec("ROLLBACK");
        throw error;
    }
}