import { useState } from 'react'
import { ArrowUpRight, Building2 } from 'lucide-react'
import { getInitials, type AlumniRecord } from '@/lib/alumni'
import { useRevealOnScroll } from '@/lib/motion'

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

  const exact = COMPANY_LOGOS.find((logo) => logo === slug)
  if (exact) return exact

  const tokens = slug.split('-')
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

function CompanyLogo({ company, size = 'md' }: { company: string; size?: 'sm' | 'md' }) {
  const [iconError, setIconError] = useState(false)
  const slug = resolveCompanyLogoSlug(company)
  const hasCustomIcon = Boolean(slug) && !iconError
  const boxClass = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'

  if (!hasCustomIcon) {
    return <Building2 className={`${boxClass} shrink-0 text-[#8C919B]`} />
  }

  return (
    <img
      src={`./companies/${slug}.png`}
      alt={`${company} logo`}
      loading="lazy"
      onError={() => setIconError(true)}
      className={`${boxClass} shrink-0 rounded-[2px] object-contain transition-transform duration-200 group-hover:scale-105`}
    />
  )
}

function Portrait({
  alumni,
  compact = false,
}: {
  alumni: AlumniRecord
  compact?: boolean
}) {
  const [imgError, setImgError] = useState(false)
  const hasPhoto = Boolean(alumni.profilePic) && !imgError

  const sizeClass = compact ? 'h-10 w-10' : 'h-24 w-20 sm:h-28 sm:w-22'

  return (
    <div
      className={`relative ${sizeClass} shrink-0 overflow-hidden rounded-[2px] border border-[#E2DDD5] bg-[#F2EFE9] transition-colors duration-300 group-hover:border-[#1B4DFF]/40`}
    >
      {hasPhoto ? (
        <img
          src={alumni.profilePic}
          alt={alumni.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover grayscale-[35%] contrast-[1.03] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06] group-hover:grayscale-0"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center border-t-2 border-t-[#1B4DFF] bg-[#EFECE5]">
          <span
            className={`font-serif italic text-[#1B4DFF] transition-transform duration-300 group-hover:scale-105 ${
              compact ? 'text-sm' : 'text-2xl'
            }`}
          >
            {getInitials(alumni.name)}
          </span>
        </div>
      )}
    </div>
  )
}

function NotesList({ notes, compact = false }: { notes: string[]; compact?: boolean }) {
  if (notes.length === 0) return null

  return (
    <div
      className={
        compact
          ? 'mt-1.5 flex flex-col gap-0.5 border-l-2 border-[#E2DDD5] pl-2 transition-colors duration-200 group-hover:border-[#1B4DFF]/60'
          : 'mt-2.5 flex flex-col gap-1 border-l-2 border-[#E2DDD5] pl-2.5 transition-colors duration-200 group-hover:border-[#1B4DFF]/60'
      }
    >
      {notes.map((note) => (
        <p
          key={note}
          className={
            compact
              ? 'text-[11.5px] leading-snug text-[#525866]'
              : 'text-[12px] leading-[1.45] text-[#525866]'
          }
        >
          {note}
        </p>
      ))}
    </div>
  )
}

function getDesignationLines(alumni: AlumniRecord): string[] {
  const uniqueDesignations = deduplicateCaseInsensitive(alumni.designations)
  if (uniqueDesignations.length > 0) return uniqueDesignations
  if (alumni.companies.length === 0) {
    return [alumni.year ? `Class of ${alumni.year}` : 'PSG CSE']
  }
  return []
}

export function AlumniCard({
  alumni,
  index = 0,
}: {
  alumni: AlumniRecord
  index?: number
}) {
  const { ref, isVisible } = useRevealOnScroll<HTMLElement>()
  const designationLines = getDesignationLines(alumni)
  const notes = deduplicateCaseInsensitive(alumni.notes)
  const delayMs = (index % 3) * 55

  return (
    <article
      ref={ref}
      style={{ animationDelay: isVisible ? `${delayMs}ms` : undefined }}
      className={`group relative flex h-full flex-col justify-between border-t border-[#E2DDD5] pt-5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 ${
        isVisible ? 'animate-card-enter' : 'opacity-0'
      }`}
    >
      {/* Sweeping cobalt accent hairline on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-[2px] w-full origin-left scale-x-0 bg-[#1B4DFF] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-x-100"
      />

      <div>
        <div className="flex items-start gap-4">
          <Portrait alumni={alumni} />

          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="truncate text-[17px] font-semibold tracking-[-0.015em] text-[#111318] transition-colors duration-200 group-hover:text-[#0F3CC9]">
                {alumni.name}
              </h3>
              <div className="flex shrink-0 items-center gap-1.5">
                {alumni.year && (
                  <span className="font-mono text-xs font-medium text-[#1B4DFF] tabular-nums">
                    {alumni.year}
                  </span>
                )}
                {alumni.linkedinUrl && (
                  <a
                    href={alumni.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${alumni.name} on LinkedIn`}
                    className="inline-flex items-center justify-center rounded-[2px] p-0.5 text-[#8C919B] transition-all duration-200 hover:text-[#1B4DFF] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#1B4DFF]"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>

            {designationLines.length > 0 && (
              <div className="mt-1 flex flex-col gap-0.5 font-serif text-[15px] italic leading-snug text-[#525866]">
                {designationLines.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </div>
            )}

            {alumni.companies.length > 0 && (
              <div className="mt-3 flex flex-col gap-1.5">
                {alumni.companies.map((company) => (
                  <div
                    key={company}
                    className="flex items-center gap-2 text-sm font-medium text-[#111318]"
                  >
                    <CompanyLogo company={company} />
                    <span className="leading-snug">{company}</span>
                  </div>
                ))}
              </div>
            )}

            <NotesList notes={notes} />
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#E2DDD5]/70 pt-2.5 text-xs text-[#8C919B]">
        <span className="truncate" title={alumni.course}>
          {alumni.course}
        </span>
        {alumni.degreeType !== 'Other' && (
          <span className="shrink-0 font-mono text-[11px] tracking-wider text-[#525866] uppercase">
            {alumni.degreeType}
          </span>
        )}
      </div>
    </article>
  )
}

export function AlumniListRow({
  alumni,
  index = 0,
}: {
  alumni: AlumniRecord
  index?: number
}) {
  const { ref, isVisible } = useRevealOnScroll<HTMLElement>()
  const designationLines = getDesignationLines(alumni)
  const notes = deduplicateCaseInsensitive(alumni.notes)
  const delayMs = (index % 8) * 25

  return (
    <article
      ref={ref}
      style={{ animationDelay: isVisible ? `${delayMs}ms` : undefined }}
      className={`group relative grid grid-cols-1 gap-3 border-b border-[#E2DDD5] px-2.5 py-4 transition-colors duration-200 hover:bg-[#F2EFE9]/80 md:grid-cols-12 md:items-center md:gap-4 ${
        isVisible ? 'animate-card-enter' : 'opacity-0'
      }`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-full w-[2px] origin-top scale-y-0 bg-[#1B4DFF] transition-transform duration-200 ease-out group-hover:scale-y-100"
      />

      <div className="flex items-center gap-3 md:col-span-4">
        <Portrait alumni={alumni} compact />
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#111318] transition-colors group-hover:text-[#0F3CC9]">
            {alumni.name}
          </h3>
          {designationLines.length > 0 && (
            <p className="truncate font-serif text-sm italic text-[#525866]">
              {designationLines.join(' · ')}
            </p>
          )}
          <NotesList notes={notes} compact />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 md:col-span-4">
        {alumni.companies.length > 0 ? (
          alumni.companies.map((company) => (
            <div
              key={company}
              className="flex items-center gap-1.5 text-sm font-medium text-[#111318]"
            >
              <CompanyLogo company={company} size="sm" />
              <span>{company}</span>
            </div>
          ))
        ) : (
          <span className="text-xs text-[#8C919B]">—</span>
        )}
      </div>

      <div className="truncate text-xs text-[#525866] md:col-span-2" title={alumni.course}>
        {alumni.degreeType !== 'Other' ? alumni.degreeType : alumni.course}
      </div>

      <div className="flex items-center justify-between gap-2 md:col-span-2 md:justify-end">
        <span className="font-mono text-xs font-medium text-[#1B4DFF] tabular-nums">
          {alumni.year || '—'}
        </span>
        {alumni.linkedinUrl && (
          <a
            href={alumni.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${alumni.name} on LinkedIn`}
            className="inline-flex items-center gap-1 font-mono text-[11px] tracking-wider text-[#525866] uppercase transition-colors hover:text-[#1B4DFF]"
          >
            Profile
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
        )}
      </div>
    </article>
  )
}
