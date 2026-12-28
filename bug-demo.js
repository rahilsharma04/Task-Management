import { tasks, moveTask } from "./contract.js";

const reversed = [...tasks].reverse();

console.log("Selected task ID:", reversed[0].id);

const wrong = tasks.map((task, index) =>
    index === 0 ? { ...task, status: "Done" } : task
);

console.log("Incorrect result:");
console.table(wrong);

const correct = moveTask(tasks, reversed[0].id, "Done");

console.log("Correct result:");
console.table(correct);