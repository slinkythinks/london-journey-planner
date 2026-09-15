import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: [
        'favicon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
      ],
      manifest: {
        name: 'London Journey Planner',
        short_name: 'Journey Planner',
        description: 'London journeys, live rail information and platform tips.',
        theme_color: '#2563eb',
        background_color: '#f3f4f6',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      workbox: {
        // Cache the built app shell and static imported data/assets. This is
        // what makes PlatformTipsResults, platformTips.json and train images
        // available after the app has first loaded online.
        globPatterns: [
          '**/*.{js,css,html,ico,png,svg,jpg,jpeg,webp,json}',
        ],

        // Do NOT runtime-cache TfL, Darwin or map API responses. Platform tips
        // are static; live journey/departure results must remain online-only.
        runtimeCaching: [],
      },
    }),
  ],
})
