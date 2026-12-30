import { createServer } from 'vite';
import { createApp } from './server.js';

const app = createApp('tasks.db');

app.listen(3001, '127.0.0.1', () => {
    console.log('Backend running on port 3001');
});

const vite = await createServer({
    root: './frontend',

    server: {
        host: '127.0.0.1',
        port: 5173,
        strictPort: true,

        fs: {
            allow: [process.cwd()]
        },

        proxy: {
            '/tasks': 'http://127.0.0.1:3001'
        }
    }
});

await vite.listen();
vite.printUrls();