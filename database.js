import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync("tasks.db");

db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL CHECK(length(trim(title)) > 0),
        status TEXT NOT NULL DEFAULT 'To do'
            CHECK(status IN ('To do', 'In progress', 'Done')),
        created_at TEXT NOT NULL
    )
`);

console.log("Database created successfully");

export default db;