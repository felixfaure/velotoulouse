import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
    plugins: [react()],
    // Optional: dev server proxy if you host the JCDecaux proxy locally
    // server: {
    //   proxy: {
    //     '/api/stations': {
    //       target: 'http://localhost:3000',
    //       changeOrigin: true,
    //     },
    //   },
    // },
})
