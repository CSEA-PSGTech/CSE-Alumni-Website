import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'fs'
import path from 'path'

const VIRTUAL_COMPANIES_ID = 'virtual:companies'
const RESOLVED_VIRTUAL_COMPANIES_ID = `\0${VIRTUAL_COMPANIES_ID}`
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.svg', '.webp'])

function companiesPlugin(): Plugin {
  const companiesDir = path.resolve(__dirname, 'public/companies')

  const readCompanies = () => {
    if (!fs.existsSync(companiesDir)) return []
    return fs
      .readdirSync(companiesDir, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isFile() &&
          IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()),
      )
      .map((entry) => {
        const slug = path.parse(entry.name).name
        return {
          name: slug.toUpperCase(),
          slug,
          file: entry.name,
        }
      })
      .sort((a, b) => a.slug.localeCompare(b.slug))
  }

  return {
    name: 'companies-manifest',
    resolveId(id) {
      if (id === VIRTUAL_COMPANIES_ID) {
        return RESOLVED_VIRTUAL_COMPANIES_ID
      }
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_COMPANIES_ID) {
        return `export default ${JSON.stringify(readCompanies())}`
      }
    },
    configureServer(server) {
      server.watcher.add(companiesDir)
      const invalidate = (filePath: string) => {
        if (!filePath.startsWith(companiesDir)) return
        const mod = server.moduleGraph.getModuleById(
          RESOLVED_VIRTUAL_COMPANIES_ID,
        )
        if (mod) {
          server.moduleGraph.invalidateModule(mod)
        }
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('add', invalidate)
      server.watcher.on('unlink', invalidate)
    },
  }
}

export default defineConfig({
  base: './',
  envPrefix: ['VITE_', 'API_'],
  plugins: [react(), tailwindcss(), companiesPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
