/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module 'virtual:companies' {
  export interface CompanyEntry {
    name: string
    slug: string
    file: string
  }

  const companies: readonly CompanyEntry[]
  export default companies
}
