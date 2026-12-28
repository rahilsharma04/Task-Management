import { useState, useEffect } from "react";

function App() {
    const [title, setTitle] = useState("");
    const [tasks, setTasks] = useState([]);
    const [error, setError] = useState("");
    const [retry, setRetry] = useState(null);

    useEffect(() => {
        fetch("/tasks")
            .then(res => res.json())
            .then(data => setTasks(data));
    }, []);

    async function updateStatus(id, status) {
    try {
        const res = await fetch(`/tasks/${id}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ status })
        });

        if (!res.ok) {
            throw new Error("Update failed");
        }

        const updatedTask = await res.json();

        setTasks(oldTasks =>
            oldTasks.map(task =>
                task.id === id ? updatedTask : task
            )
        );

        setError("");
        setRetry(null);

    } catch {
        setError("Unable to save status. Please try again.");
        setRetry(() => () => updateStatus(id, status));
    }
}


    async function addTask(e) {
        e.preventDefault();

        const res = await fetch("/tasks", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ title })
        });

        if (res.ok) {
            const newTask = await res.json();
            setTasks(oldTasks => [...oldTasks, newTask]);
            setTitle("");
        }
    }

    async function deleteTask(id) {
        const res = await fetch(`/tasks/${id}`, {
            method: "DELETE"
        });

        if (res.ok) {
            setTasks(oldTasks =>
                oldTasks.filter(task => task.id !== id)
            );
        }
    }

    function reverseTasks() {
        setTasks(oldTasks => [...oldTasks].reverse());
    }
    

    return (
        <div>
            <h1>Task Management</h1>

            <form onSubmit={addTask}>
                <input
                    type="text"
                    placeholder="Enter task title"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    required
                />
                <button type="submit">Add Task</button>
            </form>

            <button onClick={reverseTasks}>
                Reverse Order
            </button>
            {error && (
    <div style={{ color: "red" }}>
        <p>{error}</p>
        <button onClick={retry}>Retry</button>
    </div>
)}

            {tasks.map(task => (
                <div key={task.id}>
                    <h3>{task.title}</h3>
                    <p>ID: {task.id}</p>

                    <select
                        value={task.status}
                        onChange={e =>
                            updateStatus(task.id, e.target.value)
                        }
                    >
                        <option>To do</option>
                        <option>In progress</option>
                        <option>Done</option>
                    </select>

                    <button onClick={() => deleteTask(task.id)}>
                        Delete
                    </button>

                    <hr />
                </div>
            ))}
        </div>
    );
}

export default App;