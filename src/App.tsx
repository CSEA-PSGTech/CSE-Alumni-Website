import { useEffect, useMemo, useState } from 'react'
import { Building2, Calendar, Search, Users, X } from 'lucide-react'
import { HeaderLogoStrip } from '@/components/HeaderLogoStrip'
import { AlumniCard } from '@/components/AlumniCard'
import { Input } from '@/components/ui/input'
import { fetchAlumniData, type AlumniRecord } from '@/lib/alumni'
import { fuzzyScore } from '@/lib/fuzzy'

const PAGE_SIZE = 24

export function App() {
  const [alumni, setAlumni] = useState<AlumniRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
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
    const unique = Array.from(new Set(alumni.map((a) => a.year).filter(Boolean)))
    return unique.sort((a, b) => Number(b) - Number(a))
  }, [alumni])

  const companyCount = useMemo(() => {
    return new Set(
      alumni.flatMap((a) => a.companies).map((c) => c.toLowerCase()).filter(Boolean)
    ).size
  }, [alumni])

  const filtered = useMemo(() => {
    if (!query.trim()) return alumni

    return alumni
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
  }, [alumni, query])

  const visibleAlumni = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  )
  const hasMore = visibleCount < filtered.length
  const hasActiveFilters = query !== ''

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HeaderLogoStrip />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Title & Summary Stats */}
        <section className="mb-8 flex flex-col gap-5 border-b border-slate-200 pb-7 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-blue-600 uppercase">
              PSG College of Technology
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Department of CSE Alumni
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Showcasing the proud graduates and scholars of Computer Science &amp; Engineering.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm shadow-2xs">
              <Users className="h-4 w-4 text-blue-600" />
              <span className="font-semibold text-slate-900">{alumni.length}</span>
              <span className="text-slate-500">Alumni</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm shadow-2xs">
              <Building2 className="h-4 w-4 text-blue-600" />
              <span className="font-semibold text-slate-900">{companyCount}</span>
              <span className="text-slate-500">Companies</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm shadow-2xs">
              <Calendar className="h-4 w-4 text-blue-600" />
              <span className="font-semibold text-slate-900">{years.length}</span>
              <span className="text-slate-500">Batches</span>
            </div>
          </div>
        </section>

        {/* Search */}
        <section className="mb-6 flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setVisibleCount(PAGE_SIZE)
              }}
              placeholder="Search by name, company, designation, course, or batch..."
              aria-label="Search alumni"
              className="pl-9"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setVisibleCount(PAGE_SIZE)
              }}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </section>

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              {`No alumni match "${query.trim()}".`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try a different name, company, course, or batch.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleAlumni.map((item) => (
                <AlumniCard key={item.id} alumni={item} />
              ))}
            </div>

            <div className="mt-8 flex flex-col items-center gap-3">
              <p className="text-xs text-slate-500">
                Showing {visibleAlumni.length} of {filtered.length} alumni
              </p>
              {hasMore && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  Load more ({filtered.length - visibleAlumni.length} remaining)
                </button>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}

export default App
