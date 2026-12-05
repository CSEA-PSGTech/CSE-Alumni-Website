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

  return parsed.data
    .filter((row) => {
      const name = row.Name?.trim()
      const isPsgCse = (row['PSG CSE'] ?? '').trim().toLowerCase() === 'yes'
      return Boolean(name) && isPsgCse
    })
    .map((row, index) => {
      const name = row.Name!.trim()
      const { course, degreeType } = extractPsgCseCourse(row.Education)
      const company = (row['Latest Company'] ?? '').trim()
      const designation = (row['Latest Position'] ?? '').trim()
      return {
        id: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${index}`,
        name,
        profilePic: (row['Profile Pic'] ?? '').trim(),
        company,
        companies: splitCommaSeparated(company),
        designation,
        designations: splitCommaSeparated(designation),
        course,
        degreeType,
        year: (row['PSG Year'] ?? '').trim(),
        linkedinUrl: (row['LinkedIn URL'] ?? '').trim(),
      }
    })
    .sort((a, b) => {
      const yearA = /^\d+$/.test(a.year) ? Number(a.year) : Number.POSITIVE_INFINITY
      const yearB = /^\d+$/.test(b.year) ? Number(b.year) : Number.POSITIVE_INFINITY
      if (yearA !== yearB) return yearA - yearB
      return a.name.localeCompare(b.name)
    })
}
