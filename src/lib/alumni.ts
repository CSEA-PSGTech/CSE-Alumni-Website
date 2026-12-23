import Papa from 'papaparse'

const API_TIMEOUT_MS = 8000

export interface RawAlumniRow {
  Name?: string
  'Profile Pic'?: string
  'Latest Company'?: string
  'Latest Position'?: string
  Education?: string
  Filter?: string
  Year?: string
  'LinkedIn URL'?: string
  notes?: string
  Notes?: string
}

export interface PublicAlumniProfile {
  Name?: string | null
  'Profile Pic'?: string | null
  'Latest Company'?: string | null
  'Latest Position'?: string | null
  Education?: string | null
  Filter?: boolean | null
  Year?: number | null
  'LinkedIn URL'?: string | null
  notes?: string[] | null
}

export interface PublicAlumniYearGroup {
  year: number | null
  profiles: PublicAlumniProfile[]
}

export interface PublicProfilePageResponse {
  groups: PublicAlumniYearGroup[]
  page: number
  limit: number
  total: number
  hasNext: boolean
}

export interface PublicProfileStatsResponse {
  total: number
  companyCount: number
  minYear: number | null
  maxYear: number | null
  decades: number[]
}

export interface AlumniYearGroup {
  year: string
  items: AlumniRecord[]
}

export interface AlumniPageResult {
  groups: AlumniYearGroup[]
  page: number
  limit: number
  total: number
  hasNext: boolean
}

export interface AlumniPageOptions {
  page: number
  limit: number
  matched?: boolean
  yearFrom?: number
  yearTo?: number
  signal?: AbortSignal
}

export interface AlumniSearchOptions extends AlumniPageOptions {
  q: string
}

export interface AlumniRecord {
  id: string
  name: string
  profilePic: string
  company: string
  companies: string[]
  designation: string
  designations: string[]
  course: string
  degreeType: string
  year: string
  linkedinUrl: string
  notes: string[]
}

/**
 * Splits a comma-separated CSV field into trimmed, non-empty items while
 * keeping common corporate suffixes (e.g. ", Inc.", ", Ltd.") attached.
 */
export function splitCommaSeparated(value?: string): string[] {
  if (!value) return []
  return value
    .split(/,\s*(?!(?:Inc|LLC|Ltd|LLP|Corp|Co|Pvt)\b\.?)/i)
    .map((item) => item.trim())
    .filter(Boolean)
}

/**
 * Extracts the PSG College of Technology CSE/Computer Science/MCA course
 * from a semicolon-separated Education string.
 */
export function extractPsgCseCourse(education?: string): { course: string; degreeType: string } {
  if (!education) {
    return { course: 'Computer Science & Engineering', degreeType: 'Other' }
  }

  const segments = education
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)

  const psgCseSegment = segments.find((seg) => {
    const lower = seg.toLowerCase()
    const isPsg = lower.includes('psg college of technology')
    const isCse =
      lower.includes('computer science') ||
      lower.includes('cse') ||
      lower.includes('computer applications')
    return isPsg && isCse
  })

  if (!psgCseSegment) {
    return { course: 'Computer Science & Engineering', degreeType: 'Other' }
  }

  // Strip the "PSG College of Technology - " prefix if present
  const cleaned = psgCseSegment
    .replace(/^PSG College of Technology\s*-\s*/i, '')
    .trim()

  const lower = cleaned.toLowerCase()
  let degreeType = 'Other'
  if (lower.includes('bachelor of engineering') || lower.includes('b.e') || lower.includes(' - be,')) {
    degreeType = 'BE'
  } else if (lower.includes('master of computer applications') || lower.includes('mca')) {
    degreeType = 'MCA'
  } else if (lower.includes('master of engineering') || lower.includes('m.e') || lower.includes('m.tech')) {
    degreeType = 'ME / M.Tech'
  } else if (lower.includes('ph.d') || lower.includes('doctor')) {
    degreeType = 'PhD'
  }

  return {
    course: cleaned || 'Computer Science & Engineering',
    degreeType,
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'PA'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/**
 * Normalizes a LinkedIn profile URL into a canonical primary key
 * (lowercase, https, no www., no query/hash, no trailing slash).
 */
export function normalizeLinkedInUrl(url?: string): string {
  const trimmed = (url ?? '').trim()
  if (!trimmed) return ''

  try {
    const hasProtocol = /^https?:\/\//i.test(trimmed)
    const looksLikeDomain = /^[^/]+\.[^/]+/.test(trimmed)

    if (!hasProtocol && !looksLikeDomain) {
      const segments = trimmed.split(/[?#]/)[0].split('/').filter(Boolean)
      return (segments[segments.length - 1] ?? '').toLowerCase()
    }

    const withProtocol = hasProtocol ? trimmed : `https://${trimmed}`
    const parsed = new URL(withProtocol)
    const segments = parsed.pathname.split('/').filter(Boolean)
    return (segments[segments.length - 1] ?? '').toLowerCase()
  } catch {
    const clean = trimmed
      .split(/[?#]/)[0]
      .replace(/^https?:\/\/[^/]+/i, '')
      .replace(/\/+$/, '')
    const segments = clean.split('/').filter(Boolean)
    return (segments[segments.length - 1] ?? '').toLowerCase()
  }
}

function sanitizeHttpsUrl(url?: string | null): string {
  const trimmed = (url ?? '').trim()
  if (!trimmed) return ''
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' ? parsed.toString() : ''
  } catch {
    return ''
  }
}

function buildRecord(
  input: {
    name?: string | null
    profilePic?: string | null
    company?: string | null
    designation?: string | null
    education?: string | null
    year?: string | number | null
    linkedinUrl?: string | null
    notes: string[]
  },
  index: number,
): AlumniRecord | null {
  const name = (input.name ?? '').trim()
  if (!name) return null

  const { course, degreeType } = extractPsgCseCourse((input.education ?? '').trim())
  const company = (input.company ?? '').trim()
  const designation = (input.designation ?? '').trim()
  const rawLinkedinUrl = (input.linkedinUrl ?? '').trim()
  const normalizedLinkedin = normalizeLinkedInUrl(rawLinkedinUrl)
  const primaryKey =
    normalizedLinkedin ||
    `no-linkedin-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${String(input.year ?? 'na')}-${index}`
  const year =
    input.year === null || input.year === undefined ? '' : String(input.year).trim()

  return {
    id: primaryKey,
    name,
    profilePic: sanitizeHttpsUrl(input.profilePic),
    company,
    companies: splitCommaSeparated(company),
    designation,
    designations: splitCommaSeparated(designation),
    course,
    degreeType,
    year,
    linkedinUrl: sanitizeHttpsUrl(rawLinkedinUrl),
    notes: input.notes.map((n) => n.trim()).filter(Boolean),
  }
}

function upsertAlumniRecord(
  recordsByKey: Map<string, AlumniRecord>,
  incoming: AlumniRecord,
): void {
  const existing = recordsByKey.get(incoming.id)
  if (!existing) {
    recordsByKey.set(incoming.id, incoming)
    return
  }

  // Merge any missing fields from a duplicate row into the existing record
  if (!existing.profilePic && incoming.profilePic) existing.profilePic = incoming.profilePic
  if (!existing.company && incoming.company) {
    existing.company = incoming.company
    existing.companies = incoming.companies
  }
  if (!existing.designation && incoming.designation) {
    existing.designation = incoming.designation
    existing.designations = incoming.designations
  }
  if (!existing.year && incoming.year) existing.year = incoming.year
  if (existing.degreeType === 'Other' && incoming.degreeType !== 'Other') {
    existing.course = incoming.course
    existing.degreeType = incoming.degreeType
  }
  if (incoming.notes.length > 0) {
    const seen = new Set(existing.notes.map((n) => n.toLowerCase()))
    for (const note of incoming.notes) {
      if (!seen.has(note.toLowerCase())) {
        seen.add(note.toLowerCase())
        existing.notes.push(note)
      }
    }
  }
}

function sortAlumniRecords(recordsByKey: Map<string, AlumniRecord>): AlumniRecord[] {
  return Array.from(recordsByKey.values()).sort((a, b) => {
    const yearA = /^\d+$/.test(a.year) ? Number(a.year) : Number.POSITIVE_INFINITY
    const yearB = /^\d+$/.test(b.year) ? Number(b.year) : Number.POSITIVE_INFINITY
    if (yearA !== yearB) return yearA - yearB
    return a.name.localeCompare(b.name)
  })
}

function isPublicProfilePageResponse(value: unknown): value is PublicProfilePageResponse {
  if (!value || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  return (
    Array.isArray(obj.groups) &&
    typeof obj.page === 'number' &&
    typeof obj.limit === 'number' &&
    typeof obj.total === 'number' &&
    typeof obj.hasNext === 'boolean'
  )
}

function isPublicProfileStatsResponse(value: unknown): value is PublicProfileStatsResponse {
  if (!value || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  return (
    typeof obj.total === 'number' &&
    typeof obj.companyCount === 'number' &&
    Array.isArray(obj.decades)
  )
}

function createRequestSignal(callerSignal?: AbortSignal): {
  signal: AbortSignal
  cleanup: () => void
} {
  const controller = new AbortController()
  const timeoutId = globalThis.setTimeout(() => {
    controller.abort(new DOMException('Request timed out', 'TimeoutError'))
  }, API_TIMEOUT_MS)

  const onAbort = () => {
    controller.abort(callerSignal?.reason)
  }

  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort(callerSignal.reason)
    } else {
      callerSignal.addEventListener('abort', onAbort, { once: true })
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      globalThis.clearTimeout(timeoutId)
      callerSignal?.removeEventListener('abort', onAbort)
    },
  }
}

function normalizeBaseUrl(apiUrl: string): string {
  return apiUrl.trim().replace(/\/+$/, '')
}

export function getApiBaseUrl(): string {
  return (import.meta.env.API_URL ?? '').trim()
}

function mapApiGroups(groups: PublicAlumniYearGroup[], pageOffset: number): AlumniYearGroup[] {
  const mapped: AlumniYearGroup[] = []
  let index = pageOffset * 1000

  for (const group of groups) {
    if (!Array.isArray(group.profiles)) continue
    const yearLabel = group.year === null || group.year === undefined ? 'Other' : String(group.year)
    const recordsByKey = new Map<string, AlumniRecord>()

    for (const item of group.profiles) {
      if (item.Filter !== true) continue
      const record = buildRecord(
        {
          name: item.Name,
          profilePic: item['Profile Pic'],
          company: item['Latest Company'],
          designation: item['Latest Position'],
          education: item.Education,
          year: item.Year ?? group.year,
          linkedinUrl: item['LinkedIn URL'],
          notes: Array.isArray(item.notes) ? item.notes : [],
        },
        index++,
      )
      if (record) upsertAlumniRecord(recordsByKey, record)
    }

    if (recordsByKey.size > 0) {
      mapped.push({
        year: yearLabel,
        items: Array.from(recordsByKey.values()),
      })
    }
  }

  return mapped
}

/**
 * Merges incoming year-grouped results into existing groups while preserving
 * the server's order (`year ASC NULLS LAST`) and deduplicating by record id.
 */
export function mergeYearGroups(
  existing: AlumniYearGroup[],
  incoming: AlumniYearGroup[],
): AlumniYearGroup[] {
  if (existing.length === 0) return incoming
  if (incoming.length === 0) return existing

  const result: AlumniYearGroup[] = existing.map((group) => ({
    year: group.year,
    items: [...group.items],
  }))
  const groupIndexByYear = new Map<string, number>()
  const recordsById = new Map<string, AlumniRecord>()

  result.forEach((group, idx) => {
    groupIndexByYear.set(group.year, idx)
    for (const item of group.items) {
      recordsById.set(item.id, item)
    }
  })

  for (const group of incoming) {
    let targetIdx = groupIndexByYear.get(group.year)
    if (targetIdx === undefined) {
      targetIdx = result.length
      result.push({ year: group.year, items: [] })
      groupIndexByYear.set(group.year, targetIdx)
    }
    const targetItems = result[targetIdx].items
    for (const item of group.items) {
      const prev = recordsById.get(item.id)
      if (!prev) {
        recordsById.set(item.id, item)
        targetItems.push(item)
      } else {
        const temp = new Map<string, AlumniRecord>([[prev.id, prev]])
        upsertAlumniRecord(temp, item)
      }
    }
  }

  return result
}

function appendPageQueryParams(params: URLSearchParams, options: AlumniPageOptions): void {
  params.set('page', String(options.page))
  params.set('limit', String(options.limit))
  if (options.matched !== undefined) params.set('matched', String(options.matched))
  if (options.yearFrom !== undefined) params.set('yearFrom', String(options.yearFrom))
  if (options.yearTo !== undefined) params.set('yearTo', String(options.yearTo))
}

async function fetchPublicPage(url: string, page: number, callerSignal?: AbortSignal): Promise<AlumniPageResult> {
  const { signal, cleanup } = createRequestSignal(callerSignal)
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal,
    })
    if (!response.ok) {
      throw new Error(`Failed to load alumni API (${response.status})`)
    }
    const payload: unknown = await response.json()
    if (!isPublicProfilePageResponse(payload)) {
      throw new Error('Unexpected alumni API response format')
    }
    return {
      groups: mapApiGroups(payload.groups, page),
      page: payload.page,
      limit: payload.limit,
      total: payload.total,
      hasNext: payload.hasNext,
    }
  } finally {
    cleanup()
  }
}

export function fetchAlumniPage(apiUrl: string, options: AlumniPageOptions): Promise<AlumniPageResult> {
  const baseUrl = normalizeBaseUrl(apiUrl)
  const params = new URLSearchParams()
  appendPageQueryParams(params, { ...options, matched: options.matched ?? true })
  return fetchPublicPage(`${baseUrl}/profile?${params.toString()}`, options.page, options.signal)
}

export function searchAlumniPage(
  apiUrl: string,
  options: AlumniSearchOptions,
): Promise<AlumniPageResult> {
  const baseUrl = normalizeBaseUrl(apiUrl)
  const params = new URLSearchParams()
  const trimmed = options.q.trim()
  if (trimmed) params.set('q', trimmed)
  appendPageQueryParams(params, { ...options, matched: options.matched ?? true })
  return fetchPublicPage(
    `${baseUrl}/profile/search?${params.toString()}`,
    options.page,
    options.signal,
  )
}

export async function fetchAlumniStats(
  apiUrl: string,
  matched = true,
  callerSignal?: AbortSignal,
): Promise<PublicProfileStatsResponse> {
  const baseUrl = normalizeBaseUrl(apiUrl)
  const { signal, cleanup } = createRequestSignal(callerSignal)
  try {
    const response = await fetch(`${baseUrl}/profile/stats?matched=${String(matched)}`, {
      headers: { Accept: 'application/json' },
      signal,
    })
    if (!response.ok) {
      throw new Error(`Failed to load alumni stats (${response.status})`)
    }
    const payload: unknown = await response.json()
    if (!isPublicProfileStatsResponse(payload)) {
      throw new Error('Unexpected alumni stats response format')
    }
    return payload
  } finally {
    cleanup()
  }
}

export async function fetchAlumniFromCsv(csvPath = './data/psg_cse_alumni.csv'): Promise<AlumniRecord[]> {
  const response = await fetch(csvPath)
  if (!response.ok) {
    throw new Error(`Failed to load alumni CSV (${response.status})`)
  }
  const csvText = await response.text()

  const parsed = Papa.parse<RawAlumniRow>(csvText, {
    header: true,
    skipEmptyLines: true,
  })

  const recordsByKey = new Map<string, AlumniRecord>()

  parsed.data.forEach((row, index) => {
    const isMatch = (row.Filter ?? '').trim().toLowerCase() === 'yes'
    if (!isMatch) return

    const record = buildRecord(
      {
        name: row.Name,
        profilePic: row['Profile Pic'],
        company: row['Latest Company'],
        designation: row['Latest Position'],
        education: row.Education,
        year: row.Year,
        linkedinUrl: row['LinkedIn URL'],
        notes: splitCommaSeparated((row.notes ?? row.Notes ?? '').trim()),
      },
      index,
    )
    if (record) upsertAlumniRecord(recordsByKey, record)
  })

  return sortAlumniRecords(recordsByKey)
}

export async function fetchAlumniData(csvPath = './data/psg_cse_alumni.csv'): Promise<AlumniRecord[]> {
  return fetchAlumniFromCsv(csvPath)
}
