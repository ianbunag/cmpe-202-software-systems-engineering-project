import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  server: {
    host: true,
    port: 3000,
  },
  plugins: [
    react(),
    {
      name: 'serve-version',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/version') {
            req.url = '/version.json'
          }
          next()
        })
      },
    },
  ],
})
