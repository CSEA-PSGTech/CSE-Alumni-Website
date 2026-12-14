import Papa from 'papaparse'

export interface RawAlumniRow {
  Name?: string
  'Profile Pic'?: string
  'Latest Company'?: string
  'Latest Position'?: string
  Education?: string
  'PSG CSE'?: string
  'PSG Year'?: string
  'LinkedIn URL'?: string
  notes?: string
  Notes?: string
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

export async function fetchAlumniData(csvPath = './data/psg_cse_alumni.csv'): Promise<AlumniRecord[]> {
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
    const name = row.Name?.trim()
    const isPsgCse = (row['PSG CSE'] ?? '').trim().toLowerCase() === 'yes'
    if (!name || !isPsgCse) return

    const { course, degreeType } = extractPsgCseCourse(row.Education)
    const company = (row['Latest Company'] ?? '').trim()
    const designation = (row['Latest Position'] ?? '').trim()
    const rawLinkedinUrl = (row['LinkedIn URL'] ?? '').trim()
    const normalizedLinkedin = normalizeLinkedInUrl(rawLinkedinUrl)
    const primaryKey =
      normalizedLinkedin || `no-linkedin-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${index}`

    const incoming: AlumniRecord = {
      id: primaryKey,
      name,
      profilePic: (row['Profile Pic'] ?? '').trim(),
      company,
      companies: splitCommaSeparated(company),
      designation,
      designations: splitCommaSeparated(designation),
      course,
      degreeType,
      year: (row['PSG Year'] ?? '').trim(),
      linkedinUrl: rawLinkedinUrl,
      notes: splitCommaSeparated((row.notes ?? row.Notes ?? '').trim()),
    }

    const existing = recordsByKey.get(primaryKey)
    if (!existing) {
      recordsByKey.set(primaryKey, incoming)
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
  })

  return Array.from(recordsByKey.values()).sort((a, b) => {
    const yearA = /^\d+$/.test(a.year) ? Number(a.year) : Number.POSITIVE_INFINITY
    const yearB = /^\d+$/.test(b.year) ? Number(b.year) : Number.POSITIVE_INFINITY
    if (yearA !== yearB) return yearA - yearB
    return a.name.localeCompare(b.name)
  })
}
