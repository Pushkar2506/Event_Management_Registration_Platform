import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const { API_PORT = '3000' } = loadEnv(mode, process.cwd(), 'API_PORT');

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target: `http://127.0.0.1:${API_PORT}`,
          // Express compares the browser origin with the incoming host.
          changeOrigin: false,
        },
      },
    },
  };
});
