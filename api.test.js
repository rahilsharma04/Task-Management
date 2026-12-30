import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './server.js';
import { once } from 'node:events';

test("API validation and stale version", async (t) => {

    const app = createApp(":memory:");
    const server = app.listen(0, "127.0.0.1");

    t.after(async () => {
        await new Promise(resolve => server.close(resolve));
        app.locals.board.close();
    });

    await once(server, "listening");

    const url = `http://127.0.0.1:${server.address().port}/tasks`;

    const request = (method, path, body) => {
        return fetch(url + path, {
            method,
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        });
    };

    const created = await request("POST", "", {
        title: "Draft landing page"
    });

    assert.equal(created.status, 201);

    const task = await created.json();

    const first = await request("PATCH", "/" + task.id, {
        status: "In progress",
        version: 1
    });

    assert.equal(first.status, 200);

    const second = await request("PATCH", "/" + task.id, {
        status: "Done",
        version: 1
    });

    assert.equal(second.status, 409);

    const missing = await request("PATCH", "/99", {
        status: "Done",
        version: 1
    });

    assert.equal(missing.status, 404);

    const invalid = await request("POST", "", {
        title: "  \t\n"
    });

    assert.equal(invalid.status, 400);

    console.log("Created:", created.status);
    console.log("First update:", first.status);
    console.log("Stale update:", second.status);
    console.log("Unknown ID:", missing.status);
    console.log("Invalid title:", invalid.status);
});