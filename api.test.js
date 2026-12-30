import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './server.js';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test("Day 3 - API and SQLite verification", async (t) => {

    // Create a separate temporary database
    const folder = mkdtempSync(join(tmpdir(), "task-test-"));
    const file = join(folder, "api-test.db");

    const app = createApp(file);
    const server = app.listen(0, "127.0.0.1");

    // Independent database connection
    const db = new DatabaseSync(file, { readOnly: true });

    // Cleanup after testing
    t.after(async () => {
        await new Promise(resolve => server.close(resolve));
        db.close();
        app.locals.board.close();
        rmSync(folder, { recursive: true, force: true });
    });

    await once(server, "listening");

    const url = `http://127.0.0.1:${server.address().port}/tasks`;

    // Function to send API requests
    const request = async (method, path, body) => {
        const response = await fetch(url + path, {
            method,
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        });

        return {
            status: response.status,
            data: await response.json()
        };
    };

    // Read actual database records
    const getRows = () => {
        return db.prepare(
            "SELECT * FROM tasks ORDER BY id"
        ).all().map(row => ({ ...row }));
    };

    // Compare expected and actual database records
    const verify = (name, response, expectedStatus, rows) => {
        assert.equal(response.status, expectedStatus);
        assert.deepEqual(getRows(), rows);

        console.log(
            `${name}: ${response.status} - PASS | SQLite verified`
        );
    };

    // 1. Create a task
    const created = await request("POST", "", {
        title: "Draft landing page"
    });

    const task = created.data;

    assert.equal(task.title, "Draft landing page");
    assert.equal(task.status, "To do");
    assert.equal(task.version, 1);
    assert.ok(Number.isSafeInteger(task.id) && task.id > 0);
    assert.ok(!Number.isNaN(Date.parse(task.created_at)));

    verify("1. Create task", created, 201, [task]);

    // 2. Retrieve all tasks
    const list = await request("GET", "");

    assert.deepEqual(list.data, [task]);

    verify("2. Retrieve all tasks", list, 200, [task]);

    // 3. Retrieve a single task
    const detail = await request("GET", "/" + task.id);

    assert.deepEqual(detail.data, task);

    verify("3. Retrieve by ID", detail, 200, [task]);

    // 4. Valid status update
    const updated = await request("PATCH", "/" + task.id, {
        status: "In progress",
        version: task.version
    });

    const current = {
        ...task,
        status: "In progress",
        version: task.version + 1
    };

    assert.deepEqual(updated.data, current);

    verify("4. Valid update", updated, 200, [current]);

    // 5. Stale version update
    const stale = await request("PATCH", "/" + task.id, {
        status: "Done",
        version: task.version
    });

    assert.equal(stale.data.error, "Stale version");
    assert.deepEqual(stale.data.current, current);

    verify("5. Stale version", stale, 409, [current]);

    // 6. Update unknown ID
    const missing = await request("PATCH", "/9999", {
        status: "Done",
        version: 1
    });

    assert.equal(missing.data.error, "Task not found");

    verify("6. Unknown update ID", missing, 404, [current]);

    // 7. Whitespace title
    const blank = await request("POST", "", {
        title: "  \t\n"
    });

    assert.equal(blank.data.error, "Invalid title");

    verify("7. Blank title", blank, 400, [current]);

    // 8. Invalid status
    const invalidStatus = await request(
        "PATCH", "/" + task.id, {
            status: "Cancelled",
            version: current.version
        }
    );

    assert.equal(invalidStatus.data.error, "Invalid input");

    verify("8. Invalid status", invalidStatus, 400, [current]);

    // 9. Retrieve unknown ID
    const unknown = await request("GET", "/9999");

    assert.equal(unknown.data.error, "Task not found");

    verify("9. Unknown ID", unknown, 404, [current]);

    // 10. Retrieve invalid ID
    const invalidID = await request("GET", "/abc");

    assert.equal(invalidID.data.error, "Invalid ID");

    verify("10. Invalid ID", invalidID, 400, [current]);

    // 11. Create duplicate title
    const duplicate = await request("POST", "", {
        title: "Draft landing page"
    });

    const secondTask = duplicate.data;

    assert.notEqual(secondTask.id, task.id);
    assert.equal(secondTask.title, task.title);
    assert.equal(secondTask.status, "To do");
    assert.equal(secondTask.version, 1);

    verify("11. Duplicate title", duplicate, 201,
        [current, secondTask]);

    // 12. Final list verification
    const finalList = await request("GET", "");

    assert.deepEqual(finalList.data, [current, secondTask]);
    assert.equal(finalList.data.length, 2);

    verify("12. Final list", finalList, 200,
        [current, secondTask]);

    console.log("\nFinal SQLite Records:");
    console.table(getRows());

    console.log("\nAll 12 API checks passed successfully.");
});