const STATES = ["To do", "In progress", "Done"];

const tasks = [
    {
        id: 1,
        title: "Draft landing page",
        status: "To do",
        created_at: new Date().toISOString()
    },

    {
        id: 2,
        title: "Review copy",
        status: "In progress",
        created_at: new Date().toISOString()
    },

    {
        id: 3,
        title: "Draft landing page",
        status: "To do",
        created_at: new Date().toISOString()
    }
];

function moveTask(list, id, status) {
    if (!STATES.includes(status)) {
        throw new Error("Invalid status");
    }
    if (!list.some(task => task.id === id)) {
    throw new Error("Task not found");
}

    return list.map(task =>
        task.id === id ? { ...task, status } : task
    );
}

export { STATES, tasks, moveTask };

