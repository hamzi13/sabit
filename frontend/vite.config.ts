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
}))
