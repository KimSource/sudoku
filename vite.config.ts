import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/sudoku/',
  plugins: [
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      manifest: {
        id: '/sudoku/',
        name: 'Sudoku',
        short_name: 'Sudoku',
        description: 'Learn Sudoku with logical hints',
        start_url: '/sudoku/',
        scope: '/sudoku/',
        display: 'standalone',
        theme_color: '#2563eb',
        background_color: '#ffffff',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        cacheId: 'sudoku',
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        navigateFallback: '/sudoku/index.html',
        skipWaiting: false,
        clientsClaim: true,
      },
    }),
  ],
})
