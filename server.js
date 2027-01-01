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

    // Store successful submission IDs
    store.db.exec(`
        CREATE TABLE IF NOT EXISTS submissions (
            request_id TEXT PRIMARY KEY,
            task_id INTEGER NOT NULL,
            title TEXT NOT NULL
        ) STRICT;
    `);

    // Find an existing submission
    const findSubmission = store.db.prepare(`
        SELECT * FROM submissions
        WHERE request_id = ?
    `);

    // Save a successful submission
    const saveSubmission = store.db.prepare(`
        INSERT INTO submissions (
            request_id,
            task_id,
            title
        )
        VALUES (?, ?, ?)
    `);

    // Retrieve all tasks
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

    // Create a task safely
    app.post("/tasks", async (req, res, next) => {

        try {

            const { title, requestId } = req.body ?? {};

            // Validate title
            if (
                typeof title !== "string" ||
                !title.trim()
            ) {
                return res.status(400).json({
                    error: "Invalid title"
                });
            }

            // Validate request ID
            if (
                requestId !== undefined &&
                (
                    typeof requestId !== "string" ||
                    !requestId.trim() ||
                    requestId.length > 100
                )
            ) {
                return res.status(400).json({
                    error: "Invalid request ID"
                });
            }

            const cleanTitle = title.trim();

            // Two-second delay for Day 5 testing
            if (process.env.TEST_DELAY === "true") {
                await new Promise(resolve =>
                    setTimeout(resolve, 2000)
                );
            }

            // Start database transaction
            store.db.exec("BEGIN IMMEDIATE");

            let task;
            let responseStatus;

            try {

                const existing = requestId
                    ? findSubmission.get(requestId)
                    : null;

                // Handle repeated submission
                if (existing) {

                    if (existing.title !== cleanTitle) {

                        store.db.exec("ROLLBACK");

                        return res.status(409).json({
                            error: "Request ID already used for another task"
                        });
                    }

                    task = store.find.get(existing.task_id);

                    if (!task) {

                        store.db.exec("ROLLBACK");

                        return res.status(410).json({
                            error: "Previously created task was deleted"
                        });
                    }

                    responseStatus = 200;

                } else {

                    // Create a new task
                    task = store.create.get(
                        cleanTitle,
                        new Date().toISOString()
                    );

                    // Record the request ID
                    if (requestId) {
                        saveSubmission.run(
                            requestId,
                            task.id,
                            task.title
                        );
                    }

                    responseStatus = 201;
                }

                // Save changes permanently
                store.db.exec("COMMIT");

            } catch (error) {

                if (store.db.isTransaction) {
                    store.db.exec("ROLLBACK");
                }

                throw error;
            }

            res.status(responseStatus).json(task);

        } catch (error) {
            next(error);
        }
    });

    // Update task safely
    app.patch("/tasks/:id", (req, res) => {

        const id = Number(req.params.id);
        const { status, version } = req.body ?? {};

        if (
            !Number.isSafeInteger(id) ||
            id < 1 ||
            !STATES.includes(status) ||
            !Number.isInteger(version) ||
            version < 1
        ) {
            return res.status(400).json({
                error: "Invalid input"
            });
        }

        const result = store.move.run(
            status,
            id,
            version
        );

        const current = store.find.get(id);

        if (!current) {
            return res.status(404).json({
                error: "Task not found"
            });
        }

        // Prevent stale updates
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

        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id < 1) {
            return res.status(400).json({
                error: "Invalid ID"
            });
        }

        const result = store.remove.run(id);

        res.sendStatus(
            result.changes ? 204 : 404
        );
    });

    // Database error handling
    app.use((error, req, res, next) => {

        if (error.type === "entity.parse.failed") {
            return res.status(400).json({
                error: "Invalid JSON"
            });
        }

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

        console.error(error);

        res.status(500).json({
            error: "Internal server error"
        });
    });

    return app;
}