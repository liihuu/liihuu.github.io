import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { statSync } from 'node:fs'

// Use decoded file sizes so compression and browser cache hits have the same weight.
function loadingResources() {
  return {
    name: 'loading-resource-sizes',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        // Development modules are transformed on demand and have no build-time size.
        if (!bundle) return html
        const sizes = {
          '/avatar.jpg': statSync(new URL('./public/avatar.jpg', import.meta.url)).size,
        }
        for (const file of Object.values(bundle)) {
          if (file.type === 'chunk' || file.fileName.endsWith('.css')) {
            sizes['/' + file.fileName] = Buffer.byteLength(
              file.type === 'chunk' ? file.code : file.source,
            )
          }
        }
        return html.replace('/* built resource sizes */ null', JSON.stringify(sizes))
      },
    },
  }
}

export default defineConfig({
  base: '/',
  cacheDir: '.vite/studio',
  plugins: [react(), loadingResources()],
})
