import assert from "node:assert/strict";

// Sample tasks with identical titles
const tasks = [
    {
        id: 6,
        title: "Prepare internship report",
        status: "To do",
        version: 1
    },
    {
        id: 7,
        title: "Prepare internship report",
        status: "To do",
        version: 1
    }
];

// Sort tasks in descending order
const sorted = [...tasks].sort((a, b) => b.id - a.id);

const selected = sorted[0];

console.log("Original tasks:");
console.table(tasks);

console.log("Selected task ID:", selected.id);

// FAILURE: Updating using title
const wrong = tasks.map(task =>
    task.title === selected.title
        ? { ...task, status: "Done", version: task.version + 1 }
        : task
);

console.log("\nFAILURE: Update using title");
console.table(wrong);

assert.equal(wrong[0].status, "Done");
assert.equal(wrong[1].status, "Done");

console.log("Bug reproduced: Both tasks updated incorrectly.");

// RECOVERY: Updating using unique ID
const correct = tasks.map(task =>
    task.id === selected.id
        ? { ...task, status: "Done", version: task.version + 1 }
        : task
);

console.log("\nRECOVERY: Update using unique ID");
console.table(correct);

assert.deepEqual(correct[0], tasks[0]);
assert.equal(correct[1].status, "Done");
assert.equal(correct[1].version, 2);

console.log("PASS: Only the selected task was updated.");

// NORMAL CASE: Updating a task with a unique title
const normal = [
    {
        id: 8,
        title: "Review documentation",
        status: "To do",
        version: 1
    }
];

const result = normal.map(task =>
    task.id === 8
        ? { ...task, status: "Done", version: task.version + 1 }
        : task
);

console.log("\nNORMAL CASE:");
console.table(result);

assert.equal(result[0].status, "Done");
assert.equal(result[0].version, 2);

console.log("PASS: Normal update successful.");