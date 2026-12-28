import test from "node:test";
import assert from "node:assert/strict";
import { tasks, moveTask } from "./contract.js";

test("Update task after reversing list", () => {
    const result = moveTask([...tasks].reverse(), 3, "Done");

    assert.equal(result.find(t => t.id === 3).status, "Done");
    assert.equal(result.find(t => t.id === 1).status, "To do");
});

test("Existing tasks remain unchanged after adding a task", () => {
    const newTasks = [
        ...tasks,
        {
            id: 4,
            title: "New task",
            status: "To do",
            created_at: new Date().toISOString()
        }
    ];

    const result = moveTask([...newTasks].reverse(), 3, "Done");

    assert.equal(result.find(t => t.id === 3).status, "Done");
    assert.equal(result.find(t => t.id === 1).status, "To do");
    assert.equal(result.find(t => t.id === 2).status, "In progress");
    assert.equal(result.find(t => t.id === 4).status, "To do");
});