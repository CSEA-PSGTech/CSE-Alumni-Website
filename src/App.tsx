import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, LayoutGrid, List, Search, X } from 'lucide-react'
import { HeaderLogoStrip } from '@/components/HeaderLogoStrip'
import { CompanyMarquee } from '@/components/CompanyMarquee'
import { AlumniCard, AlumniListRow } from '@/components/AlumniCard'
import {
  fetchAlumniFromCsv,
  fetchAlumniPage,
  fetchAlumniStats,
  getApiBaseUrl,
  mergeYearGroups,
  searchAlumniPage,
  type AlumniRecord,
  type AlumniYearGroup,
  type PublicProfileStatsResponse,
} from '@/lib/alumni'
import { fuzzyScore } from '@/lib/fuzzy'
import { useCountUp, useRevealOnScroll } from '@/lib/motion'

const PAGE_SIZE = 24
const SEARCH_DEBOUNCE_MS = 300

type ViewMode = 'grid' | 'list'
type DataMode = 'api' | 'csv'

function parseDecadeRange(decade: string): { yearFrom?: number; yearTo?: number } {
  const match = /^(\d{4})s$/.exec(decade)
  if (!match) return {}
  const start = Number(match[1])
  return { yearFrom: start, yearTo: start + 9 }
}

function getDecadeLabel(year: string): string | null {
  if (!/^\d{4}$/.test(year)) return null
  const decade = Math.floor(Number(year) / 10) * 10
  return `${decade}s`
}

function BatchSectionHeader({ year, count }: { year: string; count: number }) {
  const { ref, isVisible } = useRevealOnScroll<HTMLDivElement>('0px 0px -20px 0px')

  return (
    <div ref={ref} className="mb-6">
      <div
        className={`flex items-baseline justify-between pb-2.5 ${
          isVisible ? 'animate-editorial-up' : 'opacity-0'
        }`}
      >
        <h2 className="font-serif text-2xl font-normal tracking-tight text-[#111318] sm:text-[1.7rem]">
          {year === 'Other' ? (
            <span className="italic text-[#525866]">Batch Unspecified</span>
          ) : (
            <>
              Class of{' '}
              <span className="font-mono text-xl font-medium text-[#1B4DFF] tabular-nums">
                {year}
              </span>
            </>
          )}
        </h2>
        <span className="font-mono text-[11px] tracking-wider text-[#8C919B] uppercase tabular-nums">
          {count} {count === 1 ? 'entry' : 'entries'}
        </span>
      </div>
      <div
        className={`h-px w-full bg-[#111318]/15 ${
          isVisible ? 'animate-editorial-rule' : 'scale-x-0'
        }`}
      />
    </div>
  )
}

export function App() {
  const apiBaseUrl = useMemo(() => getApiBaseUrl(), [])
  const [dataMode, setDataMode] = useState<DataMode>(apiBaseUrl ? 'api' : 'csv')

  // API mode state
  const [apiGroups, setApiGroups] = useState<AlumniYearGroup[]>([])
  const [apiStats, setApiStats] = useState<PublicProfileStatsResponse | null>(null)
  const [apiPage, setApiPage] = useState(0)
  const [apiTotal, setApiTotal] = useState(0)
  const [apiHasNext, setApiHasNext] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)

  // CSV fallback mode state
  const [csvAlumni, setCsvAlumni] = useState<AlumniRecord[]>([])
  const [csvVisibleCount, setCsvVisibleCount] = useState(PAGE_SIZE)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [selectedDecade, setSelectedDecade] = useState<string>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [showBackToTop, setShowBackToTop] = useState(false)

  const initializedRef = useRef(false)
  const reqIdRef = useRef(0)
  const activeAbortRef = useRef<AbortController | null>(null)

  // Debounce search query for API requests
  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed === debouncedQuery) return
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed)
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [query, debouncedQuery])

  const loadCsvFallback = useCallback(async (signal?: AbortSignal) => {
    try {
      const records = await fetchAlumniFromCsv()
      if (signal?.aborted) return
      setDataMode('csv')
      setCsvAlumni(records)
      setCsvVisibleCount(PAGE_SIZE)
      setError(null)
    } catch (err: unknown) {
      if (signal?.aborted) return
      setError(err instanceof Error ? err.message : 'Unable to load alumni data')
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }, [])

  // Initial load
  useEffect(() => {
    const controller = new AbortController()
    const run = async () => {
      if (!apiBaseUrl) {
        await loadCsvFallback(controller.signal)
        initializedRef.current = true
        return
      }

      try {
        const [statsRes, pageRes] = await Promise.all([
          fetchAlumniStats(apiBaseUrl, true, controller.signal),
          fetchAlumniPage(apiBaseUrl, {
            page: 0,
            limit: PAGE_SIZE,
            matched: true,
            signal: controller.signal,
          }),
        ])
        if (controller.signal.aborted) return
        setDataMode('api')
        setApiStats(statsRes)
        setApiGroups(pageRes.groups)
        setApiPage(pageRes.page)
        setApiTotal(pageRes.total)
        setApiHasNext(pageRes.hasNext)
        setError(null)
        setLoading(false)
      } catch (err: unknown) {
        if (controller.signal.aborted) return
        console.warn('Alumni API unavailable, falling back to local CSV.', err)
        await loadCsvFallback(controller.signal)
      } finally {
        initializedRef.current = true
      }
    }

    void run()
    return () => {
      controller.abort()
    }
  }, [apiBaseUrl, loadCsvFallback])

  const fetchApiResults = useCallback(
    async (nextPage: number, append: boolean) => {
      if (!apiBaseUrl || dataMode !== 'api') return

      activeAbortRef.current?.abort()
      const controller = new AbortController()
      activeAbortRef.current = controller
      const reqId = ++reqIdRef.current

      if (append) {
        setLoadingMore(true)
      } else {
        setLoading(true)
      }
      setError(null)

      const { yearFrom, yearTo } = parseDecadeRange(selectedDecade)
      try {
        const res = debouncedQuery
          ? await searchAlumniPage(apiBaseUrl, {
              q: debouncedQuery,
              page: nextPage,
              limit: PAGE_SIZE,
              matched: true,
              yearFrom,
              yearTo,
              signal: controller.signal,
            })
          : await fetchAlumniPage(apiBaseUrl, {
              page: nextPage,
              limit: PAGE_SIZE,
              matched: true,
              yearFrom,
              yearTo,
              signal: controller.signal,
            })

        if (reqId !== reqIdRef.current || controller.signal.aborted) return

        setApiGroups((prev) => (append ? mergeYearGroups(prev, res.groups) : res.groups))
        setApiPage(res.page)
        setApiTotal(res.total)
        setApiHasNext(res.hasNext)
      } catch (err: unknown) {
        if (reqId !== reqIdRef.current || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Unable to load alumni data')
      } finally {
        if (reqId === reqIdRef.current && !controller.signal.aborted) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [apiBaseUrl, dataMode, debouncedQuery, selectedDecade],
  )

  // Refetch page 0 when search query or decade filter changes in API mode
  useEffect(() => {
    if (!initializedRef.current || dataMode !== 'api') return
    void fetchApiResults(0, false)
  }, [dataMode, debouncedQuery, selectedDecade, fetchApiResults])

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 480)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const csvYears = useMemo(() => {
    const unique = Array.from(
      new Set(csvAlumni.map((a) => a.year).filter((y) => /^\d{4}$/.test(y))),
    )
    return unique.sort((a, b) => Number(a) - Number(b))
  }, [csvAlumni])

  const decades = useMemo(() => {
    if (dataMode === 'api') {
      return (apiStats?.decades ?? []).map((d) => `${d}s`)
    }
    const set = new Set<string>()
    for (const y of csvYears) {
      const dec = getDecadeLabel(y)
      if (dec) set.add(dec)
    }
    return Array.from(set)
  }, [dataMode, apiStats, csvYears])

  const csvCompanyCount = useMemo(() => {
    return new Set(
      csvAlumni.flatMap((a) => a.companies).map((c) => c.toLowerCase()).filter(Boolean),
    ).size
  }, [csvAlumni])

  const totalAlumniStat = dataMode === 'api' ? (apiStats?.total ?? apiTotal) : csvAlumni.length
  const totalCompanyStat = dataMode === 'api' ? (apiStats?.companyCount ?? 0) : csvCompanyCount

  const animatedAlumniCount = useCountUp(totalAlumniStat, 850)
  const animatedCompanyCount = useCountUp(totalCompanyStat, 850)

  const yearSpan = useMemo(() => {
    if (dataMode === 'api') {
      const min = apiStats?.minYear
      const max = apiStats?.maxYear
      if (!min && !max) return '—'
      if (min && max && min !== max) return `${min}–${max}`
      return String(min ?? max)
    }
    if (csvYears.length === 0) return '—'
    if (csvYears.length === 1) return csvYears[0]
    return `${csvYears[0]}–${csvYears[csvYears.length - 1]}`
  }, [dataMode, apiStats, csvYears])

  const csvFiltered = useMemo(() => {
    if (dataMode !== 'csv') return []
    const base =
      selectedDecade === 'all'
        ? csvAlumni
        : csvAlumni.filter((item) => getDecadeLabel(item.year) === selectedDecade)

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
          item.notes.join(' '),
        ]),
      }))
      .filter((entry): entry is { item: AlumniRecord; score: number } => entry.score !== null)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.item)
  }, [dataMode, csvAlumni, query, selectedDecade])

  const visibleAlumni = useMemo(() => {
    if (dataMode === 'api') {
      return apiGroups.flatMap((group) => group.items)
    }
    return csvFiltered.slice(0, csvVisibleCount)
  }, [dataMode, apiGroups, csvFiltered, csvVisibleCount])

  const batchGroups = useMemo<AlumniYearGroup[]>(() => {
    if (dataMode === 'api') {
      return apiGroups
    }
    const groups: AlumniYearGroup[] = []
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
  }, [dataMode, apiGroups, visibleAlumni])

  const matchedTotal = dataMode === 'api' ? apiTotal : csvFiltered.length
  const hasMore = dataMode === 'api' ? apiHasNext : csvVisibleCount < csvFiltered.length
  const hasActiveFilters = query !== '' || selectedDecade !== 'all'
  const showBatchHeaders =
    viewMode === 'grid' && (dataMode === 'api' ? debouncedQuery === '' : query.trim() === '')
  const progressPercent =
    matchedTotal > 0 ? Math.min(100, Math.round((visibleAlumni.length / matchedTotal) * 100)) : 0

  function resetFilters() {
    setQuery('')
    setDebouncedQuery('')
    setSelectedDecade('all')
    setCsvVisibleCount(PAGE_SIZE)
  }

  function handleLoadMore() {
    if (dataMode === 'api') {
      if (loadingMore || !apiHasNext) return
      void fetchApiResults(apiPage + 1, true)
    } else {
      setCsvVisibleCount((count) => count + PAGE_SIZE)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#111318]">
      <HeaderLogoStrip />

      {/* Asymmetric Editorial Hero */}
      <section className="relative overflow-hidden border-b border-[#E2DDD5]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(ellipse 65% 55% at 85% 20%, rgba(27, 77, 255, 0.055), transparent 70%)',
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <div className="overflow-hidden">
                <p className="animate-editorial-mask font-mono text-[11px] font-medium tracking-[0.2em] text-[#1B4DFF] uppercase">
                  PSG College of Technology · Department of CSE
                </p>
              </div>
              <h1 className="mt-4 text-4xl font-semibold tracking-[-0.03em] leading-[0.98] text-[#111318] sm:text-5xl lg:text-[3.75rem]">
                <span className="block overflow-hidden pb-1">
                  <span
                    style={{ animationDelay: '70ms' }}
                    className="animate-editorial-mask block"
                  >
                    Computer Science
                  </span>
                </span>
                <span className="block overflow-hidden pb-1">
                  <span
                    style={{ animationDelay: '150ms' }}
                    className="animate-editorial-mask block"
                  >
                    &amp; Engineering{' '}
                    <span className="font-serif font-normal italic text-[#1B4DFF]">
                      Alumni Index
                    </span>
                  </span>
                </span>
              </h1>
            </div>

            <div
              style={{ animationDelay: '220ms' }}
              className="animate-editorial-up flex flex-col justify-between gap-6 lg:col-span-5 lg:pl-6"
            >
              <p className="text-[15px] leading-relaxed text-[#525866]">
                Celebrating the graduates, researchers, architects, and founders of
                PSG Tech CSE — chronicled chronologically from our earliest batches to
                today.
              </p>
              <div>
                <div className="animate-editorial-rule mb-3.5 h-px w-full bg-[#E2DDD5]" />
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-xs text-[#525866] tabular-nums">
                  <span>
                    <strong className="text-sm font-medium text-[#111318]">
                      {animatedAlumniCount}
                    </strong>{' '}
                    Alumni
                  </span>
                  <span className="text-[#C7C1B6]">·</span>
                  <span>
                    <strong className="text-sm font-medium text-[#111318]">
                      {animatedCompanyCount}
                    </strong>{' '}
                    Companies
                  </span>
                  <span className="text-[#C7C1B6]">·</span>
                  <span>
                    <strong className="text-sm font-medium text-[#111318]">
                      {yearSpan}
                    </strong>{' '}
                    Batches
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <CompanyMarquee />

      {/* Sticky Frosted-Paper Search & Controls */}
      <div className="sticky top-0 z-20 border-b border-[#E2DDD5]/80 bg-[#FAF8F4]/92 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <div className="flex items-center gap-3 border-b border-[#111318]/25 pb-2 transition-colors focus-within:border-[#1B4DFF]">
                <Search className="h-4 w-4 shrink-0 text-[#8C919B]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    const next = e.target.value
                    setQuery(next)
                    if (next.trim() === '') {
                      setDebouncedQuery('')
                    }
                    setCsvVisibleCount(PAGE_SIZE)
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
            </div>

            <div className="flex items-center justify-between gap-4 sm:justify-end">
              <span className="font-mono text-[11px] tracking-wider text-[#525866] uppercase tabular-nums">
                Showing {visibleAlumni.length} of {matchedTotal}
              </span>

              <div
                role="group"
                aria-label="View mode"
                className="inline-flex items-center rounded-[2px] border border-[#E2DDD5] bg-white"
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
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
              <span className="font-mono text-[11px] tracking-[0.14em] text-[#8C919B] uppercase">
                Batch Era:
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedDecade('all')
                  setCsvVisibleCount(PAGE_SIZE)
                }}
                className={`border-b-2 pb-0.5 font-mono text-xs transition-all duration-200 ${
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
                    setCsvVisibleCount(PAGE_SIZE)
                  }}
                  className={`border-b-2 pb-0.5 font-mono text-xs tabular-nums transition-all duration-200 ${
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
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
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
          <div className="flex flex-col items-center gap-3 border-t border-b border-red-300 bg-red-50/60 px-4 py-6 text-center text-sm text-red-800">
            <p>{error}</p>
            {dataMode === 'api' && (
              <button
                type="button"
                onClick={() => void fetchApiResults(0, false)}
                className="rounded-[2px] border border-red-300 bg-white px-4 py-1.5 font-mono text-xs uppercase tracking-wider text-red-800 transition-colors hover:bg-red-100"
              >
                Retry
              </button>
            )}
          </div>
        ) : matchedTotal === 0 ? (
          <div className="border-t border-b border-[#E2DDD5] py-14 text-center">
            <p className="font-serif text-xl italic text-[#111318]">
              No alumni match {query.trim() ? `"${query.trim()}"` : 'the selected batch era'}.
            </p>
            <p className="mt-1.5 text-xs text-[#525866]">
              Try a different name, company, course, or reset the batch filter.
            </p>
          </div>
        ) : showBatchHeaders ? (
          <div className="space-y-14">
            {batchGroups.map((group) => (
              <section key={group.year}>
                <BatchSectionHeader year={group.year} count={group.items.length} />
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
            <div className="hidden grid-cols-12 gap-4 border-b border-[#E2DDD5] px-2.5 py-2.5 font-mono text-[11px] tracking-[0.14em] text-[#8C919B] uppercase md:grid">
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
        {!loading && !error && matchedTotal > 0 && (
          <footer className="mt-14 flex flex-col items-center gap-4 border-t border-[#E2DDD5] pt-8">
            <p className="font-mono text-xs tracking-wider text-[#525866] uppercase tabular-nums">
              Showing {visibleAlumni.length} of {matchedTotal} alumni
            </p>
            <div className="h-0.5 w-48 overflow-hidden bg-[#E2DDD5]">
              <div
                className="h-full bg-[#1B4DFF] transition-all duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            {hasMore && (
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="mt-1 inline-flex items-center justify-center rounded-[2px] border border-[#111318] bg-transparent px-7 py-2.5 font-mono text-xs font-medium tracking-[0.16em] text-[#111318] uppercase transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#111318] hover:text-[#FAF8F4] disabled:pointer-events-none disabled:opacity-50"
              >
                {loadingMore
                  ? 'Loading...'
                  : `Load next ${Math.min(PAGE_SIZE, matchedTotal - visibleAlumni.length)}`}
              </button>
            )}
          </footer>
        )}
      </main>

      {/* Back to top */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Back to top"
        className={`fixed right-6 bottom-6 z-30 inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#111318]/20 bg-[#FAF8F4]/95 text-[#111318] backdrop-blur-sm transition-all duration-300 hover:border-[#1B4DFF] hover:bg-[#1B4DFF] hover:text-[#FAF8F4] ${
          showBackToTop
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <ArrowUp className="h-4 w-4" />
      </button>
    </div>
  )
}

export default App
