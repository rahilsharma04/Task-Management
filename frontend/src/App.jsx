import React, { useState, useEffect, useRef } from 'react';
import { STATES } from '../../contract.js';
import './App.css';

function App() {
    const [rows, setRows] = useState([]);
    const [title, setTitle] = useState('');
    const [reverse, flip] = useState(false);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);

    // Track the latest GET request
    const latestRequest = useRef(0);

    async function send(method = 'GET', id = '', data) {

        let requestId;

        if (method === 'GET') {
            requestId = ++latestRequest.current;
            setLoading(true);
        } else {
            setBusy(true);
        }

        setError(null);

        try {
            const r = await fetch(
                '/tasks' + (id !== '' ? '/' + id : ''),
                {
                    method,
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(data)
                }
            );

            // Ignore outdated GET responses
            if (
                method === 'GET' &&
                requestId !== latestRequest.current
            ) {
                return;
            }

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

            // Handle API errors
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

                // Only the newest response can update the board
                if (requestId !== latestRequest.current) {
                    return;
                }

                if (!Array.isArray(saved)) {
                    throw Error('Invalid task list received.');
                }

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

            // Ignore errors from outdated requests
            if (
                method === 'GET' &&
                requestId !== latestRequest.current
            ) {
                return;
            }

            setError({
                message: e.name === 'TypeError'
                    ? 'Unable to connect to the server. Please retry.'
                    : e.message,

                retry: () => send(method, id, data)
            });

        } finally {

            if (method === 'GET') {

                if (requestId === latestRequest.current) {
                    setLoading(false);
                }

            } else {
                setBusy(false);
            }
        }
    }

    // Load tasks when application starts
    useEffect(() => {
        send();

        return () => {
            latestRequest.current++;
        };
    }, []);

    // Sort tasks without modifying original state
    const sortedRows = [...rows].sort((a, b) =>
        reverse ? b.id - a.id : a.id - b.id
    );

    return (
        <main>

            <small>WORKSPACE / DAY 04</small>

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

                if (!title.trim() || busy || loading) {
                    return;
                }

                send('POST', '', {
                    title: title.trim()
                });
            }}>

                <input
                    aria-label="Task title"
                    disabled={busy || loading}
                    placeholder="Draft landing page"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                />

                <button
                    disabled={busy || loading || !title.trim()}
                >
                    + Add Task
                </button>

            </form>

            {/* Loading state */}
            {loading && (
                <p role="status">
                    Loading tasks...
                </p>
            )}

            {/* Error handling */}
            {error && (
                <p role="alert">

                    {error.message}

                    <button
                        disabled={busy || loading}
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
            {!rows.length && !loading && !busy && !error && (
                <p>
                    No tasks available. Add your first task above.
                </p>
            )}

            {/* Display task count */}
            {!loading && !error && (
                <p>
                    Total Tasks: {rows.length}
                </p>
            )}

            {/* Display sorted tasks */}
            {!loading && sortedRows.map(t => (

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
                        disabled={busy || loading}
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
                        disabled={busy || loading}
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