import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    base: '/',
    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },
    server: {
      port: 5173,
      open: true,
    },
    define: {
      // Inject WHOOP client ID at build time — never the secret
      __WHOOP_CLIENT_ID__: JSON.stringify(env.VITE_WHOOP_CLIENT_ID || 'YOUR_WHOOP_CLIENT_ID'),
    },
  };
});
