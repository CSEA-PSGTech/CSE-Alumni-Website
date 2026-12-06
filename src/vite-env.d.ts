/// <reference types="vite/client" />

declare module 'virtual:companies' {
  export interface CompanyEntry {
    name: string
    slug: string
    file: string
  }

  const companies: readonly CompanyEntry[]
  export default companies
}
