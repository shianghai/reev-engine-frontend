import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The portal talks to the engine API (default http://localhost:3000), which now
// serves the admin endpoints under /api/admin. Vite proxies /api during
// development so there are no cross-origin concerns.
const ADMIN_TARGET = process.env.ADMIN_TARGET || 'http://localhost:3000';

export default defineConfig({
    plugins: [react()],
    server: {
        port: 5180,
        proxy: {
            '/api': {
                target: ADMIN_TARGET,
                changeOrigin: true,
            },
        },
    },
});
