import express from "express";
import db from "./database.js";
import { STATES } from "./contract.js";

const app = express();

app.use(express.json());

app.get("/tasks", (req, res) => {
    const tasks = db.prepare("SELECT * FROM tasks").all();
    res.status(200).json(tasks);
});

app.post("/tasks", (req, res) => {
    const { title } = req.body;

    if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({
            error: "Title is required"
        });
    }

    const task = db.prepare(`
        INSERT INTO tasks (title, status, created_at)
        VALUES (?, ?, ?)
        RETURNING *
    `).get(title.trim(), "To do", new Date().toISOString());

    res.status(201).json(task);
});

app.patch("/tasks/:id", (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;

    if (!STATES.includes(status)) {
        return res.status(400).json({
            error: "Invalid status"
        });
    }

    const task = db.prepare(`
        UPDATE tasks SET status = ?
        WHERE id = ?
        RETURNING *
    `).get(status, id);

    if (!task) {
        return res.status(404).json({
            error: "Task not found"
        });
    }

    res.status(200).json(task);
});

app.delete("/tasks/:id", (req, res) => {
    const id = Number(req.params.id);

    const result = db.prepare(`
        DELETE FROM tasks WHERE id = ?
    `).run(id);

    if (result.changes === 0) {
        return res.status(404).json({
            error: "Task not found"
        });
    }

    res.status(204).send();
});

app.listen(3001, () => {
    console.log("Server running on port 3001");
});