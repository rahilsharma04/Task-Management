import React, { useState, useEffect } from 'react';
import { STATES } from '../../contract.js';
import './App.css';

function App() {
    const [rows, setRows] = useState([]);
    const [title, setTitle] = useState('');
    const [reverse, flip] = useState(false);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    async function send(method = 'GET', id = '', data) {

        setBusy(true);
        setError(null);

        try {
            const r = await fetch(
                '/tasks' + (id ? '/' + id : ''),
                {
                    method,
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(data)
                }
            );

            // Handle stale version conflict
            if (r.status === 409 && method === 'PATCH') {

                const { current } = await r.json();

                setRows(old =>
                    old.map(t => t.id === id ? current : t)
                );

                setError({
                    message:
                        'Another user updated this task. ' +
                        'Latest status: ' + current.status +
                        '. Click Retry to apply your change.',

                    retry: () => send('PATCH', id, {
                        ...data,
                        version: current.version
                    })
                });

                return;
            }

            // Handle other errors
            if (!r.ok) {
                throw Error(
                    r.status === 404
                        ? 'Task no longer exists. Refresh the board.'
                        : r.status === 503
                        ? 'Database busy. Please try again.'
                        : r.status === 400
                        ? 'Invalid input. Please check your data.'
                        : 'Could not save or load tasks.'
                );
            }

            const saved = r.status === 204
                ? null
                : await r.json();

            // Retrieve all tasks
            if (method === 'GET') {
                setRows(saved);
            }

            // Create a new task
            if (method === 'POST') {
                setRows(old => [...old, saved]);
                setTitle('');
            }

            // Update task using unique ID
            if (method === 'PATCH') {
                setRows(old =>
                    old.map(t => t.id === id ? saved : t)
                );
            }

            // Delete task using unique ID
            if (method === 'DELETE') {
                setRows(old =>
                    old.filter(t => t.id !== id)
                );
            }

        } catch (e) {

            setError({
                message: e.message,
                retry: () => send(method, id, data)
            });

        } finally {
            setBusy(false);
        }
    }

    // Load tasks when application starts
    useEffect(() => {
        send();
    }, []);

    // Sort tasks without modifying original state
    const sortedRows = [...rows].sort((a, b) =>
        reverse ? b.id - a.id : a.id - b.id
    );

    return (
        <main>

            <small>WORKSPACE / DAY 03</small>

            <header>
                <h1>Task Board</h1>

                <button
                    onClick={() => flip(!reverse)}
                >
                    {reverse
                        ? 'Sort Ascending'
                        : 'Sort Descending'}
                </button>

                <button
                    disabled={busy}
                    onClick={() => send()}
                >
                    Refresh
                </button>
            </header>

            {/* Create task form */}
            <form onSubmit={e => {
                e.preventDefault();
                send('POST', '', { title });
            }}>

                <input
                    aria-label="Task title"
                    disabled={busy}
                    placeholder="Draft landing page"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                />

                <button disabled={busy || !title.trim()}>
                    + Add Task
                </button>

            </form>

            {/* Error handling */}
            {error && (
                <p role="alert">
                    {error.message}

                    <button
                        disabled={busy}
                        onClick={error.retry}
                    >
                        Retry
                    </button>

                    <button
                        onClick={() => setError(null)}
                    >
                        Dismiss
                    </button>
                </p>
            )}

            {/* Empty task board */}
            {!rows.length && !busy && !error && (
                <p>Add your first task above.</p>
            )}

            {/* Display task count */}
            <p>
                Total Tasks: {rows.length}
            </p>

            {/* Display sorted tasks */}
            {sortedRows.map(t => (

                <article key={t.id}>

                    <small>
                        ID: {t.id} | Version: {t.version}
                        <br />
                        Created: {t.created_at}
                    </small>

                    <strong>{t.title}</strong>

                    {/* Update task status */}
                    <select
                        aria-label={'Status for ' + t.id}
                        disabled={busy}
                        value={t.status}

                        onChange={e =>
                            send('PATCH', t.id, {
                                status: e.target.value,
                                version: t.version
                            })
                        }
                    >
                        {STATES.map(s => (
                            <option key={s} value={s}>
                                {s}
                            </option>
                        ))}
                    </select>

                    {/* Delete task */}
                    <button
                        disabled={busy}
                        onClick={() => send('DELETE', t.id)}
                    >
                        Delete
                    </button>

                </article>

            ))}

        </main>
    );
}

export default App;