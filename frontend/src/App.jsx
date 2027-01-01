import React, { useState, useEffect, useRef } from 'react';
import { STATES } from '../../contract.js';
import './App.css';

function App() {

    const [rows, setRows] = useState([]);

    const [title, setTitle] = useState(() =>
        sessionStorage.getItem('draft') || ''
    );

    const [reverse, flip] = useState(false);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const latestRequest = useRef(0);
    const saveLock = useRef(false);

    // Submit a new task
    function submitTask() {

        if (
            !title.trim() ||
            busy ||
            loading ||
            saveLock.current
        ) {
            return;
        }

        // Reuse request ID during recovery
        const requestId =
            sessionStorage.getItem('requestId') ||
            crypto.randomUUID();

        sessionStorage.setItem('requestId', requestId);

        send('POST', '', {
            title: title.trim(),
            requestId
        });
    }

    async function send(method = 'GET', id = '', data) {

        // Prevent duplicate submissions
        if (method === 'POST') {

            if (saveLock.current) return;

            saveLock.current = true;
            setSaving(true);
        }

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

                    body: JSON.stringify(data),

                    // Six-second timeout for task creation
                    signal: method === 'POST'
                        ? AbortSignal.timeout(6000)
                        : undefined
                }
            );

            // Ignore outdated GET responses
            if (
                method === 'GET' &&
                requestId !== latestRequest.current
            ) {
                return;
            }

            // Handle stale updates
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
                        : r.status === 409
                        ? 'Request ID conflict.'
                        : r.status === 410
                        ? 'Previously saved task was deleted.'
                        : 'Could not save or load tasks.'
                );
            }

            const saved = r.status === 204
                ? null
                : await r.json();

            // Retrieve tasks
            if (method === 'GET') {

                if (requestId !== latestRequest.current) {
                    return;
                }

                if (!Array.isArray(saved)) {
                    throw Error('Invalid task list received.');
                }

                setRows(saved);
            }

            // Create task safely
            if (method === 'POST') {

                // Prevent duplicate cards
                setRows(old =>
                    old.some(t => t.id === saved.id)
                        ? old
                        : [...old, saved]
                );

                // Clear draft after successful confirmation
                sessionStorage.removeItem('draft');
                sessionStorage.removeItem('requestId');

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

            if (
                method === 'GET' &&
                requestId !== latestRequest.current
            ) {
                return;
            }

            setError({

                create: method === 'POST',

                message: e.name === 'TimeoutError'
                    ? 'Save confirmation timed out. Retry safely.'
                    : e.name === 'TypeError'
                    ? 'Unable to connect to the server. Please retry.'
                    : e.message,

                // Retry with original request ID
                retry: () => send(method, id, data)
            });

        } finally {

            if (method === 'GET') {

                if (requestId === latestRequest.current) {
                    setLoading(false);
                }

            } else {

                if (method === 'POST') {
                    saveLock.current = false;
                    setSaving(false);
                }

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

    // Sort without modifying original state
    const sortedRows = [...rows].sort((a, b) =>
        reverse ? b.id - a.id : a.id - b.id
    );

    return (
        <main>

            <small>WORKSPACE / DAY 05</small>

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
                submitTask();
            }}>

                <label htmlFor="taskTitle">
                    Task Title
                </label>

                <input
                    id="taskTitle"
                    type="text"
                    placeholder="Enter task title"
                    disabled={busy || loading}
                    value={title}

                    onChange={e => {

                        const value = e.target.value;

                        // New title means new submission
                        if (value.trim() !== title.trim()) {
                            sessionStorage.removeItem('requestId');
                        }

                        // Preserve draft
                        sessionStorage.setItem('draft', value);

                        setTitle(value);

                        if (error?.create) {
                            setError(null);
                        }
                    }}
                />

                <button
                    type="submit"
                    disabled={
                        busy ||
                        loading ||
                        !title.trim()
                    }
                >
                    {saving ? 'Saving...' : '+ Add Task'}
                </button>

                {/* Blank title validation */}
                {title.length > 0 && !title.trim() && (
                    <p
                        role="alert"
                        style={{ color: 'red' }}
                    >
                        Task title cannot contain only spaces.
                    </p>
                )}

            </form>

            {/* Saving indicator */}
            {saving && (
                <p role="status">
                    Saving task. Please wait...
                </p>
            )}

            {/* Loading indicator */}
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