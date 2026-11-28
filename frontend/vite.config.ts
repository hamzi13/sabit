import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, searchForWorkspaceRoot } from 'vite'

function localPath(relative: string) {
  return decodeURIComponent(new URL(relative, import.meta.url).pathname).replace(/^\/(?=[A-Za-z]:\/)/, '')
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  envDir: mode === 'shell' ? false : undefined,
  resolve: { alias: { '@ai': localPath('../ai/src/core') } },
  server: { fs: { allow: [searchForWorkspaceRoot(localPath('.')), localPath('../ai')] } },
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
          if (id.includes('preload-helper')) return 'react'
          if (
            /[\\/]src[\\/]lib[\\/](?:chainEnv|format|time|callRules|trust|marketPrices)\.ts$/.test(id) ||
            /[\\/]ai[\\/]src[\\/]core[\\/](?!simulate\.ts).+\.ts$/.test(id)
          )
            return 'app-shared'
          if (/[\\/]src[\\/]lib[\\/](?:chain|chainApi|chainProof|chainSafety|chainWrite)\.ts$/.test(id))
            return 'wallet'
          if (/[\\/]src[\\/]lib[\\/]commitment\.ts$/.test(id)) return 'chain'
          if (!id.includes('node_modules')) return
          if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id))
            return 'react'
          if (
            id.includes('framer-motion') ||
            id.includes('motion-dom') ||
            id.includes('motion-utils')
          )
            return 'motion'
          if (id.includes('@radix-ui') || id.includes('radix-ui'))
            return 'primitives'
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
}))
