import { useEffect, useMemo, useState } from 'react'
import { LayoutGrid, List, Search, X } from 'lucide-react'
import { HeaderLogoStrip } from '@/components/HeaderLogoStrip'
import { AlumniCard, AlumniListRow } from '@/components/AlumniCard'
import { fetchAlumniData, type AlumniRecord } from '@/lib/alumni'
import { fuzzyScore } from '@/lib/fuzzy'

const PAGE_SIZE = 24

type ViewMode = 'grid' | 'list'

interface BatchGroup {
  year: string
  items: AlumniRecord[]
}

function getDecadeLabel(year: string): string | null {
  if (!/^\d{4}$/.test(year)) return null
  const decade = Math.floor(Number(year) / 10) * 10
  return `${decade}s`
}

export function App() {
  const [alumni, setAlumni] = useState<AlumniRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [selectedDecade, setSelectedDecade] = useState<string>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  useEffect(() => {
    let active = true
    fetchAlumniData()
      .then((records) => {
        if (active) {
          setAlumni(records)
          setLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load alumni data')
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [])

  const years = useMemo(() => {
    const unique = Array.from(
      new Set(alumni.map((a) => a.year).filter((y) => /^\d{4}$/.test(y)))
    )
    return unique.sort((a, b) => Number(a) - Number(b))
  }, [alumni])

  const decades = useMemo(() => {
    const set = new Set<string>()
    for (const y of years) {
      const dec = getDecadeLabel(y)
      if (dec) set.add(dec)
    }
    return Array.from(set)
  }, [years])

  const companyCount = useMemo(() => {
    return new Set(
      alumni.flatMap((a) => a.companies).map((c) => c.toLowerCase()).filter(Boolean)
    ).size
  }, [alumni])

  const yearSpan = useMemo(() => {
    if (years.length === 0) return '—'
    if (years.length === 1) return years[0]
    return `${years[0]}–${years[years.length - 1]}`
  }, [years])

  const filtered = useMemo(() => {
    const base =
      selectedDecade === 'all'
        ? alumni
        : alumni.filter((item) => getDecadeLabel(item.year) === selectedDecade)

    if (!query.trim()) return base

    return base
      .map((item) => ({
        item,
        score: fuzzyScore(query, [
          item.name,
          item.company,
          item.designation,
          item.course,
          item.degreeType,
          item.year,
        ]),
      }))
      .filter((entry): entry is { item: AlumniRecord; score: number } => entry.score !== null)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.item)
  }, [alumni, query, selectedDecade])

  const visibleAlumni = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  )

  const batchGroups = useMemo<BatchGroup[]>(() => {
    const groups: BatchGroup[] = []
    for (const item of visibleAlumni) {
      const label = item.year || 'Other'
      const last = groups[groups.length - 1]
      if (last && last.year === label) {
        last.items.push(item)
      } else {
        groups.push({ year: label, items: [item] })
      }
    }
    return groups
  }, [visibleAlumni])

  const hasMore = visibleCount < filtered.length
  const hasActiveFilters = query !== '' || selectedDecade !== 'all'
  const showBatchHeaders = viewMode === 'grid' && query.trim() === ''
  const progressPercent =
    filtered.length > 0 ? Math.min(100, Math.round((visibleAlumni.length / filtered.length) * 100)) : 0

  function resetFilters() {
    setQuery('')
    setSelectedDecade('all')
    setVisibleCount(PAGE_SIZE)
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#111318]">
      <HeaderLogoStrip />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Asymmetric Editorial Hero */}
        <section className="grid grid-cols-1 gap-8 border-b border-[#E2DDD5] pb-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="animate-editorial-fade font-mono text-[11px] font-medium tracking-[0.18em] text-[#1B4DFF] uppercase">
              PSG College of Technology · Department of CSE
            </p>
            <h1
              style={{ animationDelay: '60ms' }}
              className="animate-editorial-up mt-3 text-4xl font-semibold tracking-[-0.03em] leading-[0.98] text-[#111318] sm:text-5xl lg:text-[3.5rem]"
            >
              Computer Science &amp; Engineering{' '}
              <span className="font-serif font-normal italic text-[#1B4DFF]">
                Alumni Index
              </span>
            </h1>
          </div>

          <div
            style={{ animationDelay: '120ms' }}
            className="animate-editorial-up flex flex-col justify-between gap-5 lg:col-span-5 lg:pl-6"
          >
            <p className="text-[15px] leading-relaxed text-[#525866]">
              A curated directory of graduates, engineers, researchers, and founders from
              the Department of Computer Science &amp; Engineering, ordered chronologically
              by graduating batch.
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#E2DDD5] pt-3.5 font-mono text-xs text-[#525866] tabular-nums">
              <span>
                <strong className="font-medium text-[#111318]">{alumni.length}</strong>{' '}
                Alumni
              </span>
              <span className="text-[#C7C1B6]">·</span>
              <span>
                <strong className="font-medium text-[#111318]">{companyCount}</strong>{' '}
                Companies
              </span>
              <span className="text-[#C7C1B6]">·</span>
              <span>
                <strong className="font-medium text-[#111318]">{yearSpan}</strong>{' '}
                Batches
              </span>
            </div>
          </div>
        </section>

        {/* Underlined Search, Decade Rail & View Toggle */}
        <section className="py-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <div className="flex items-center gap-3 border-b border-[#111318]/25 pb-2 transition-colors focus-within:border-[#1B4DFF]">
                <Search className="h-4 w-4 shrink-0 text-[#8C919B]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setVisibleCount(PAGE_SIZE)
                  }}
                  placeholder="Search by name, company, designation, course, or batch..."
                  aria-label="Search alumni"
                  className="w-full bg-transparent text-[15px] text-[#111318] placeholder:text-[#8C919B] focus:outline-none"
                />
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] tracking-wider text-[#525866] uppercase transition-colors hover:text-[#1B4DFF]"
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>
              <div className="animate-editorial-rule pointer-events-none h-px w-full bg-transparent" />
            </div>

            <div className="flex items-center justify-between gap-4 sm:justify-end">
              <span className="font-mono text-[11px] tracking-wider text-[#525866] uppercase tabular-nums">
                Showing {visibleAlumni.length} of {filtered.length}
              </span>

              <div
                role="group"
                aria-label="View mode"
                className="inline-flex items-center border border-[#E2DDD5] bg-white rounded-[2px]"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] tracking-wider uppercase transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[#111318] text-[#FAF8F4]'
                      : 'text-[#525866] hover:text-[#111318]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Grid
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-pressed={viewMode === 'list'}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] tracking-wider uppercase transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[#111318] text-[#FAF8F4]'
                      : 'text-[#525866] hover:text-[#111318]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  List
                </button>
              </div>
            </div>
          </div>

          {decades.length > 1 && (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <span className="font-mono text-[11px] tracking-[0.14em] text-[#8C919B] uppercase">
                Batch Era:
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedDecade('all')
                  setVisibleCount(PAGE_SIZE)
                }}
                className={`border-b pb-0.5 font-mono text-xs transition-colors ${
                  selectedDecade === 'all'
                    ? 'border-[#1B4DFF] font-medium text-[#1B4DFF]'
                    : 'border-transparent text-[#525866] hover:text-[#111318]'
                }`}
              >
                All
              </button>
              {decades.map((decade) => (
                <button
                  key={decade}
                  type="button"
                  onClick={() => {
                    setSelectedDecade(decade)
                    setVisibleCount(PAGE_SIZE)
                  }}
                  className={`border-b pb-0.5 font-mono text-xs tabular-nums transition-colors ${
                    selectedDecade === decade
                      ? 'border-[#1B4DFF] font-medium text-[#1B4DFF]'
                      : 'border-transparent text-[#525866] hover:text-[#111318]'
                  }`}
                >
                  {decade}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Directory Content */}
        {loading ? (
          <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-44 animate-pulse border-t border-[#E2DDD5] pt-5"
              >
                <div className="flex gap-4">
                  <div className="h-24 w-20 bg-[#EFECE5]" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-4 w-2/3 bg-[#EFECE5]" />
                    <div className="h-3 w-1/2 bg-[#EFECE5]" />
                    <div className="h-3 w-3/4 bg-[#EFECE5]" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="border-t border-b border-red-300 bg-red-50/60 px-4 py-6 text-center text-sm text-red-800">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="border-t border-b border-[#E2DDD5] py-14 text-center">
            <p className="font-serif text-xl italic text-[#111318]">
              No alumni match {query.trim() ? `"${query.trim()}"` : 'the selected batch era'}.
            </p>
            <p className="mt-1.5 text-xs text-[#525866]">
              Try a different name, company, course, or reset the batch filter.
            </p>
          </div>
        ) : showBatchHeaders ? (
          <div className="space-y-12">
            {batchGroups.map((group) => (
              <section key={group.year}>
                <div className="mb-6 flex items-baseline justify-between border-b border-[#111318]/15 pb-2">
                  <h2 className="font-serif text-2xl font-normal tracking-tight text-[#111318]">
                    {group.year === 'Other' ? (
                      <span className="italic text-[#525866]">Batch Unspecified</span>
                    ) : (
                      <>
                        Class of{' '}
                        <span className="font-mono text-xl font-medium text-[#1B4DFF] tabular-nums">
                          {group.year}
                        </span>
                      </>
                    )}
                  </h2>
                  <span className="font-mono text-[11px] tracking-wider text-[#8C919B] uppercase tabular-nums">
                    {group.items.length} {group.items.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((item, idx) => (
                    <AlumniCard key={item.id} alumni={item} index={idx} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {visibleAlumni.map((item, idx) => (
              <AlumniCard key={item.id} alumni={item} index={idx} />
            ))}
          </div>
        ) : (
          <div className="border-t border-[#111318]/20">
            <div className="hidden grid-cols-12 gap-4 border-b border-[#E2DDD5] px-2 py-2.5 font-mono text-[11px] tracking-[0.14em] text-[#8C919B] uppercase md:grid">
              <div className="col-span-4">Alumnus</div>
              <div className="col-span-4">Organization</div>
              <div className="col-span-2">Program</div>
              <div className="col-span-2 text-right">Batch</div>
            </div>
            {visibleAlumni.map((item, idx) => (
              <AlumniListRow key={item.id} alumni={item} index={idx} />
            ))}
          </div>
        )}

        {/* Editorial Pagination Footer */}
        {!loading && !error && filtered.length > 0 && (
          <footer className="mt-14 flex flex-col items-center gap-4 border-t border-[#E2DDD5] pt-8">
            <p className="font-mono text-xs tracking-wider text-[#525866] uppercase tabular-nums">
              Showing {visibleAlumni.length} of {filtered.length} alumni
            </p>
            <div className="h-0.5 w-48 overflow-hidden bg-[#E2DDD5]">
              <div
                className="h-full bg-[#1B4DFF] transition-all duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            {hasMore && (
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                className="mt-1 inline-flex items-center justify-center rounded-[2px] border border-[#111318] bg-transparent px-7 py-2.5 font-mono text-xs font-medium tracking-[0.16em] text-[#111318] uppercase transition-colors duration-200 hover:bg-[#111318] hover:text-[#FAF8F4]"
              >
                Load next {Math.min(PAGE_SIZE, filtered.length - visibleAlumni.length)}
              </button>
            )}
          </footer>
        )}
      </main>
    </div>
  )
}

export default App
