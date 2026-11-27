import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      // These upstream annotations are discarded by Rollup; keep actionable warnings visible.
      onwarn(warning, warn) {
        if (
          warning.code === 'INVALID_ANNOTATION' &&
          /node_modules.*(?:ox|zod)[\\/]/.test(warning.id ?? '')
        )
          return
        warn(warning)
      },
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id))
            return 'react'
          if (
            id.includes('framer-motion') ||
            id.includes('motion-dom') ||
            id.includes('motion-utils')
          )
            return 'motion'
          if (id.includes('@radix-ui')) return 'primitives'
          if (id.includes('@tanstack')) return 'query'
          if (id.includes('wagmi')) return 'wallet'
          if (id.includes('viem')) return 'chain'
          if (
            id.includes('@noble') ||
            id.includes('@scure') ||
            /node_modules[\\/]ox[\\/]/.test(id)
          )
            return 'crypto'
          return 'vendor'
        },
      },
    },
  },
})
