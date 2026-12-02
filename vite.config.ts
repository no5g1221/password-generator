import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Vite と Tailwind CSS v4 プラグインの最小構成設定
export default defineConfig({
  plugins: [react(), tailwindcss()],
});
