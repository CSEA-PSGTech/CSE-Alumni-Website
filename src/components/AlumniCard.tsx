import { useState } from 'react'
import { Briefcase, Building2, ExternalLink, GraduationCap } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { getInitials, type AlumniRecord } from '@/lib/alumni'

const COMPANY_LOGOS = [
  'airbus',
  'amazon',
  'anthropic',
  'cisco',
  'citi',
  'google',
  'nvidia',
  'qualcomm',
  'yahoo',
  'fidelity',
  'sap'
] as const

function getCompanySlug(company: string): string {
  return company
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function resolveCompanyLogoSlug(company: string): string {
  const slug = getCompanySlug(company)
  if (!slug) return ''

  const tokens = slug.split('-')
  // Prefer exact match, then longest token/prefix match so "citi-india" -> "citi".
  const exact = COMPANY_LOGOS.find((logo) => logo === slug)
  if (exact) return exact

  const sorted = [...COMPANY_LOGOS].sort((a, b) => b.length - a.length)
  const tokenMatch = sorted.find((logo) => {
    const logoTokens = logo.split('-')
    if (logoTokens.length === 1) {
      return tokens.includes(logo)
    }
    return slug.startsWith(`${logo}-`) || slug.includes(`-${logo}-`) || slug.endsWith(`-${logo}`)
  })

  return tokenMatch ?? slug
}

function deduplicateCaseInsensitive(items: string[]): string[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    const key = item.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function CompanyRow({ company }: { company: string }) {
  const [iconError, setIconError] = useState(false)
  const slug = resolveCompanyLogoSlug(company)
  const hasCustomIcon = Boolean(slug) && !iconError

  return (
    <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
      {hasCustomIcon ? (
        <img
          src={`./companies/${slug}.png`}
          alt={`${company} logo`}
          loading="lazy"
          onError={() => setIconError(true)}
          className="h-6 w-6 shrink-0 rounded-sm object-contain"
        />
      ) : (
        <Building2 className="h-5 w-5 shrink-0 text-blue-600" />
      )}
      <span className="leading-snug">{company}</span>
    </div>
  )
}

export function AlumniCard({ alumni }: { alumni: AlumniRecord }) {
  const [imgError, setImgError] = useState(false)
  const hasPhoto = Boolean(alumni.profilePic) && !imgError

  const uniqueDesignations = deduplicateCaseInsensitive(alumni.designations)
  const designationLines =
    uniqueDesignations.length > 0
      ? uniqueDesignations
      : alumni.companies.length === 0
        ? [alumni.year ? `Class of ${alumni.year}` : 'PSG CSE']
        : []

  return (
    <Card className="group flex h-full flex-col justify-between hover:border-blue-300 hover:shadow-md">
      <CardContent className="flex flex-1 flex-col gap-5 p-6">
        <div className="flex items-start gap-4">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-blue-50">
            {hasPhoto ? (
              <img
                src={alumni.profilePic}
                alt={alumni.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-blue-700">
                {getInitials(alumni.name)}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h2 className="truncate text-base font-semibold text-slate-900">
                {alumni.name}
              </h2>
              {alumni.linkedinUrl && (
                <a
                  href={alumni.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${alumni.name} on LinkedIn`}
                  className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-600"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>

            {designationLines.length > 0 && (
              <div className="mt-1 flex items-start gap-1.5 text-sm text-slate-600">
                <Briefcase className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <div className="flex min-w-0 flex-col gap-0.5 leading-snug">
                  {designationLines.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </div>
              </div>
            )}

            {alumni.companies.length > 0 && (
              <div className="mt-2 flex flex-col gap-1.5">
                {alumni.companies.map((company) => (
                  <CompanyRow key={company} company={company} />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-auto border-t border-slate-100 pt-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5 text-xs text-slate-600">
              <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
              <span className="leading-relaxed">{alumni.course}</span>
            </div>
            {alumni.year && (
              <Badge className="shrink-0 font-semibold">
                {alumni.year}
              </Badge>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
