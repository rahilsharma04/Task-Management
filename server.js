import express from "express";
import { openStore } from "./store.js";
import { STATES } from "./contract.js";

export function createApp(file = "tasks.db") {

    const app = express();
    const store = openStore(file);

    app.locals.board = {
        close: () => store.db.close()
    };

    app.use(express.json());

    // Retrieve tasks
    app.get("/tasks", (req, res) => {
        res.json(store.all.all());
    });
    // Retrieve a single task by ID
app.get("/tasks/:id", (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({
            error: "Invalid ID"
        });
    }

    const task = store.find.get(id);

    if (!task) {
        return res.status(404).json({
            error: "Task not found"
        });
    }

    res.status(200).json(task);
});

    // Create a task
    app.post("/tasks", (req, res) => {
        const title = req.body?.title;

        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                error: "Invalid title"
            });
        }

        const row = store.create.get(
            title.trim(),
            new Date().toISOString()
        );

        res.status(201).json(row);
    });

    // Update task safely
    app.patch("/tasks/:id", (req, res) => {
        const id = Number(req.params.id);
        const { status, version } = req.body ?? {};

        if (
            !Number.isSafeInteger(id) || id < 1 ||
            !STATES.includes(status) ||
            !Number.isInteger(version) || version < 1
        ) {
            return res.status(400).json({
                error: "Invalid input"
            });
        }

        const result = store.move.run(status, id, version);

        const current = store.find.get(id);

        if (!current) {
            return res.status(404).json({
                error: "Task not found"
            });
        }

        if (result.changes === 0) {
            return res.status(409).json({
                error: "Stale version",
                current
            });
        }

        res.json(current);
    });

    // Delete a task
    app.delete("/tasks/:id", (req, res) => {
        const result = store.remove.run(
            Number(req.params.id)
        );

        res.sendStatus(result.changes ? 204 : 404);
    });

    // Database error handling
    app.use((error, req, res, next) => {
        if (error.errcode === 1555) {
            return res.status(409).json({
                error: "Duplicate ID"
            });
        }

        if ((error.errcode & 255) === 5) {
            return res.set("Retry-After", "2")
                .status(503).json({
                    error: "Database busy. Try again."
                });
        }

        res.status(500).json({
            error: "Internal server error"
        });
    });

    return app;
}