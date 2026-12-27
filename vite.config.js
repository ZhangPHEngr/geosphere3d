import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    allowedHosts: ['guidable-heat-aside.ngrok-free.dev']
  }
});
