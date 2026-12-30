import test from "node:test";
import assert from "node:assert/strict";
import { openStore, seed } from "./store.js";
import { existsSync, unlinkSync } from "node:fs";

test("Tasks survive database restart", () => {

    if (existsSync("test.db")) {
        unlinkSync("test.db");
    }

    let store = openStore("test.db");

    seed(store, [
        "Draft landing page",
        "Review copy",
        "Draft landing page"
    ]);

    store.move.run("In progress", 2, 1);

    store.db.close();

    // Reopen the database
    store = openStore("test.db");

    const rows = store.all.all();

    console.table(rows);

    assert.equal(rows.length, 3);
    assert.equal(rows[1].status, "In progress");

    store.db.close();
});
test("Transaction rollback on failure", () => {

    if (existsSync("rollback-test.db")) {
        unlinkSync("rollback-test.db");
    }

    let store = openStore("rollback-test.db");

    assert.throws(() => {
        seed(store, [
            "First task",
            "Second task",
            "   "
        ]);
    });

    store.db.close();

    store = openStore("rollback-test.db");

    const rows = store.all.all();

    console.log("Rows after rollback:", rows.length);

    assert.equal(rows.length, 0);

    store.db.close();
});

test("Duplicate ID is rejected", () => {

    let store = openStore("test.db");

    console.log("Before duplicate insertion:");
    console.table(store.all.all());

    assert.throws(() => {
        store.add.run(
            1,
            "New title",
            "To do",
            new Date().toISOString()
        );
    }, error => error.errcode === 1555);

    store.db.close();

    store = openStore("test.db");

    console.log("After duplicate insertion:");
    console.table(store.all.all());

    assert.equal(
        store.all.all()[0].title,
        "Draft landing page"
    );

    store.db.close();
});

test("Stale update is rejected", () => {

    let store = openStore("test.db");

    const first = store.move.run("In progress", 3, 1);
    const second = store.move.run("Done", 3, 1);

    console.log("First update:", first.changes);
    console.log("Second update:", second.changes);

    assert.equal(first.changes, 1);
    assert.equal(second.changes, 0);

    store.db.close();

    store = openStore("test.db");

    const task = store.all.all().find(t => t.id === 3);

    console.table([task]);

    assert.equal(task.status, "In progress");
    assert.equal(task.version, 2);

    store.db.close();
});
test("Duplicate title bug and fix", () => {

    if (existsSync("collision-test.db")) {
        unlinkSync("collision-test.db");
    }

    const store = openStore("collision-test.db");

    seed(store, [
        "Draft landing page",
        "Review copy",
        "Draft landing page"
    ]);

    store.db.exec("BEGIN IMMEDIATE");

    // Incorrect update using title
    const broken = store.db.prepare(`
        UPDATE tasks SET status = ?
        WHERE title = ?
    `);

    const wrong = broken.run("Done", "Draft landing page");

    console.log("Incorrect update:", wrong.changes);
    console.table(store.all.all());

    assert.equal(wrong.changes, 2);

    store.db.exec("ROLLBACK");

    // Correct update using ID and version
    const correct = store.move.run("Done", 3, 1);

    console.log("Correct update:", correct.changes);
    console.table(store.all.all());

    assert.equal(correct.changes, 1);

    store.db.close();
});