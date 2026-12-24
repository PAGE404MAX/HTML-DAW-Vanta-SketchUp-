import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ root: 'app', base: './', publicDir: '../web', plugins: [react()], build: { outDir: '../../web/full', emptyOutDir: true } })
