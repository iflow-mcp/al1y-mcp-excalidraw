import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { nodePolyfills } from 'vite-plugin-node-polyfills'
import path from 'path'

// Vite config file for the excalidraw web app to run through Puppeteer
export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      // To exclude specific polyfills, add them to this list.
      exclude: [
        'fs', // Excludes the polyfill for `fs` and `node:fs`.
      ],
      // Whether to polyfill specific globals.
      globals: {
        Buffer: true, // can also be 'build', 'dev', or false
        global: true,
        process: true,
      },
      // Whether to polyfill `node:` protocol imports.
      protocolImports: true,
    })
  ],
  root: './src/excalidraw',
  publicDir: '../../public',
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        screenshot: path.resolve(__dirname, 'src/excalidraw/screenshot/index.html'),
        user: path.resolve(__dirname, 'src/excalidraw/user/index.html')
      },
      output: {
        // Keep entry files in their respective directories
        entryFileNames: (chunkInfo) => {
          const name = chunkInfo.name;
          if (name === 'screenshot') {
            return 'screenshot/assets/[name]-[hash].js';
          } else if (name === 'user') {
            return 'user/assets/[name]-[hash].js';
          }
          return 'assets/[name]-[hash].js';
        },
        // Shared chunks go in the common assets folder
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]'
      }
    }
  },
  server: {
    port: 3000
  },
  define: {
    global: 'globalThis',
    'process.env': {}
  },
  optimizeDeps: {
    include: ['@excalidraw/excalidraw', '@excalidraw/mermaid-to-excalidraw']
  }
}) 