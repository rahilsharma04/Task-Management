import { openStore } from "./store.js";
import { existsSync, unlinkSync } from "node:fs";

const file = "crash-demo.db";

if (process.argv[2] === "write") {

    if (existsSync(file)) {
        unlinkSync(file);
    }

    const store = openStore(file);

    store.db.exec("BEGIN IMMEDIATE");

    store.add.run(1, "Task 1", "To do",
        new Date().toISOString());

    store.add.run(2, "Task 2", "To do",
        new Date().toISOString());

    console.log("Before crash:");
    console.table(store.all.all());

    // Simulate sudden process termination
    // without COMMIT
    process.exit(1);

} else {

    const store = openStore(file);

    console.log("After reopening:");
    console.table(store.all.all());
    console.log("Total rows:", store.all.all().length);

    store.db.close();
}